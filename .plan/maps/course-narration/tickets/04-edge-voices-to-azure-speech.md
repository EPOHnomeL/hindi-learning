---
type: task
blocked_by: []
---
# Move the Edge voices from edge-tts to the paid Azure Speech service

## Question

English (Andrew, Ava, since 2026-12-07) and Afrikaans (Willem, since 2026-12-03)
are rendered with edge-tts, which calls the Edge browser's Read Aloud endpoint.
It costs nothing, but Microsoft offers it to the browser, not to apps: nothing
licenses its audio for a course that is sold, and it can change or stop without
notice. Azure AI Speech sells the same neural voices under a commercial licence.
The owner chose (2026-12-07) to render free now and move to Azure later.

What it takes: an Azure Speech resource and key (the owner's to create), a
renderer beside `.narration/render_edge.py` that calls Azure instead, a decision
on whether the recording's model id changes (`narrationModel()` gives `edge-tts`
for every `...Neural` id; a new id would retire every Edge recording on deploy, as
the Kokoro switch did), and a re-render and upload of every Edge recording.
Pricing was quoted from memory on 2026-12-07 (about 500,000 free characters a
month, then roughly USD 15 to 16 per million) and must be checked on Azure's page.

## Done when

Every English and Afrikaans recording on prod was rendered by Azure Speech, and
the render command in the `scripts/narrate.ts` header names the Azure renderer.
