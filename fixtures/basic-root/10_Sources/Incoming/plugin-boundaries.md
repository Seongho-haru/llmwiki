---
title: Plugin boundaries source
type: source
aliases: [Plugin boundary notes]
---

Plugin-owned behavior should remain inside the plugin package. Paperclip core supplies company scoping, local-folder containment, issue orchestration, and the asset security gate.

The LLM Wiki plugin may read Paperclip issue, comment, and document text. Attachments and work products remain metadata-only.
