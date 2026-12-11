# Next steps

Left out on purpose, and what comes next.

- **Case edits by several people:** the case is one versioned document per finisher (D11). Two people editing at once get a reload, not a merge. Next: one row per action.
- **Which source was used:** "at risk" exists because the BOM doesn't say. Fix: batch or lot data from purchase orders.
- **Onboarding customer data:** upload with a per-row review; match the same supplier entered by different finishers.
- **Deeper supply chains:** multi-level BOMs down to raw materials, in the same path table.
- **Scale:** partition `supply_paths` by finisher, Postgres row-level security as a second guard, connection pooling, Alembic migrations.
- **Analytics:** flag and exposure history in a warehouse, loaded by CDC, never on the request path. Needs consent rules first.
- **News scanner:** paste an article, get a draft flag with the evidence quoted, confirmed by a person.
- **Accessibility:** a screen-reader pass (NVDA, VoiceOver) and a page title per screen.
- **Not built:** sign-up, roles, password reset, factory-level flags, notifications, CI, deployment, component tests.