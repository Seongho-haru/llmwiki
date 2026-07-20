---
title: LLM Wiki 운영 워크플로우
type: workflow
status: active
tags: [llm-wiki, workflow, paperclip]
---

# LLM Wiki 운영 워크플로우

1. 원본 자료를 `10_Sources/Incoming/`에 캡처한다. 원본은 덮어쓰거나 삭제하지 않는다.
2. 정리 요청과 진행 상태는 Paperclip 이슈에서 관리한다.
3. 원본을 끝까지 확인한 뒤 `20_Notes/`에 1차 노트를 만들고, 성격에 따라 `30_Projects/`, `40_Knowledge/`, `50_Decisions/`, `60_Workflows/`로 승격한다.
4. `[[제목]]`, `[[경로/제목]]`, `[[제목|별칭]]` 형식의 Obsidian wikilink로 관련 문서를 연결한다.
5. 탐색 경로가 달라졌다면 관련 `90_Index/` MOC를 갱신한다.
6. 근거가 부족하면 추정하지 않고 `필요한 데이터`로 부족한 주제, 필요한 원본 유형, 확인한 파일을 보고한다.
7. 변경 경로, 근거, 필요한 데이터, 후속 작업을 Paperclip 이슈 댓글에 남기고 상태를 갱신한다.

## 관련 문서

- [[LLM Wiki 운영 MOC]]
