---
description: Generates semantic labels for graphify-out communities using OpenCode itself
---

You must label the communities of the local graph **without running shell/bash commands**.

Follow these steps strictly:

1. Call the `graphify-label` tool with `action="list"` and `outDir="graphify-out"`.
2. For each returned community ID, create a short descriptive title (2 to 4 words) based on the listed files and nodes.
3. Call the `graphify-label` tool again with `action="save"`, `outDir="graphify-out"`, and `labelsJson` containing a JSON object mapping each ID to the created title.
4. Reply only with a summary of the saved labels.
