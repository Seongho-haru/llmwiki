# LLM Wiki v2 Fixture Contract

This fixture follows the native lifecycle `10_Sources -> 20_Notes -> 30_Projects -> 40_Knowledge -> 50_Decisions -> 60_Workflows -> 90_Index`.

- Preserve every file under `10_Sources/`; new captures default to `10_Sources/Incoming/`.
- Write maintained Markdown only in the other six lifecycle roots.
- Base durable writing on sources and connect pages with Obsidian wikilinks.
- Update a relevant MOC under `90_Index/` when navigation changes.
- Report operations in Paperclip issues/comments, including `필요한 데이터` when evidence is insufficient.
- Never fetch Paperclip attachment bytes or dereference work-product URLs.
