# AI Recommendation Engine

Two implementations behind **one output contract** (`Recommendation[]`): the deterministic,
rule-grounded engine shipping today, and the production LLM-backed design. Because the contract is
identical, the UI and API never change when you upgrade.

---

## Output contract

```ts
interface Recommendation {
  id: string; type: 'FLEET_ACQUISITION' | 'SECURITY_DEPOSIT_ADJUSTMENT' | 'PROMOTION_CAMPAIGN'
              | 'PRICING_ADJUSTMENT' | 'INSURANCE_BUNDLING';
  title: string; description: string; metricAffected: string;
  impactEstimate: number;                 // incremental $/month
  calculation: { label: string; value: string }[];  // auditable math, shown in UI
  parameters: Record<string, unknown>;    // machine-actionable
  status: 'OPEN' | 'APPLIED' | 'DISMISSED';
  createdAt: string;
}
```

The `calculation` array is mandatory in **both** implementations — every recommendation must be
explainable to the operator before they spend money.

---

## A. Current engine (rule-grounded, `engine/recommendations.ts`)

Deterministic rules over the live analytics — no external calls, no keys, fully reproducible:

1. **Fleet acquisition** from the top demand gap → units & ROI from
   [demand sizing](ANALYTICS_FRAMEWORK.md#6-demand-gap-sizing-enginedemandts).
2. **Deposit adjustment** when ≥ 3 leads are attributed to *Deposit Too High* → projected recovery
   = lost value × 45%.
3. **Promotion** when ≥ 3 leads are price/insurance-sensitive → projected recovery = lost value × 30%.

Ids are content-hashed so regeneration is idempotent and applied/dismissed state survives refresh.

---

## B. Production design (Claude-backed)

Use the rule engine to compute **grounded candidates + numbers**, then use an LLM to **rank,
explain, and phrase** — never to invent figures. This keeps outputs trustworthy.

### Data inputs (the grounding context)
- Demand gaps (location × class, searches, sizing math)
- Abandonment reason mix + confidence, last 7/30 days
- Funnel drop-off deltas vs prior period
- Fleet utilization & current deposit/insurance/pricing config
- Local competitor benchmarks (if available)

### LLM workflow
```
nightly cron ─► assemble grounding JSON (per tenant)
            ─► rule engine produces candidate recommendations WITH numbers
            ─► Claude: rank by impact×feasibility, write title+description,
                       flag conflicts/risks  (tool-use, structured output)
            ─► validate: every number in the text must match a candidate's calculation
            ─► persist Recommendation[]  (same contract)
```

### Prompt architecture (sketch)
- **System**: "You are 1Now's revenue analyst. You may only use numbers present in the provided
  candidates. Never fabricate figures. Output must conform to the Recommendation schema via the
  tool." 
- **User/context**: the grounding JSON + candidate list.
- **Tool / structured output**: a `Recommendation[]` schema so the model returns validated objects,
  not prose.
- **Guardrail**: post-validation rejects any recommendation whose stated numbers don't trace to a
  candidate's `calculation`. Failures fall back to the rule engine's wording.

### Model & cost
Use the latest Claude model for the nightly batch (quality over latency; it's not user-facing
real-time). Cache the grounding context; only re-run when inputs change materially. Token cost is
trivial at nightly-per-tenant cadence.

### Why grounded, not free-form
Operators act on these with capital. Hallucinated ROI is worse than no recommendation. The rule
engine guarantees the math; the LLM improves prioritization and clarity.
