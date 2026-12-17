import { tool } from "@opencode-ai/plugin"
import fs from "fs"
import path from "path"
import { execSync } from "child_process"

export default tool({
  description:
    "Manages Graphify community labels locally without an API key. " +
    "Use action='list' to read unnamed communities; action='save' to write generated labels.",
  args: {
    action: tool.schema
      .enum(["list", "save"])
      .describe("'list' reads communities without labels; 'save' writes the generated labels."),
    outDir: tool.schema.string().default("graphify-out"),
    labelsJson: tool.schema
      .string()
      .optional()
      .describe("Required when action='save'. JSON in the format {\"0\": \"Short Name\", \"1\": \"Another Name\"}"),
  },
  async execute({ action, outDir, labelsJson }) {
    const graphPath = path.join(outDir, "graph.json")
    const labelsPath = path.join(outDir, ".graphify_labels.json")

    if (!fs.existsSync(graphPath)) {
      return `Error: ${graphPath} not found. Run the graph build first.`
    }

    const existingLabels = fs.existsSync(labelsPath)
      ? JSON.parse(fs.readFileSync(labelsPath, "utf-8"))
      : {}

    if (action === "list") {
      const graph = JSON.parse(fs.readFileSync(graphPath, "utf-8"))
      const communities: Record<string, string[]> = {}

      for (const node of graph.nodes || []) {
        const cid = String(node.community ?? "")
        if (!cid || (existingLabels[cid] && !existingLabels[cid].startsWith("Community "))) {
          continue
        }
        if (!communities[cid]) communities[cid] = []
        if (communities[cid].length < 15) {
          communities[cid].push(`${node.label || node.id} (${node.source_file || ""})`)
        }
      }

      if (Object.keys(communities).length === 0) {
        return "All communities already have valid labels."
      }

      return JSON.stringify(communities, null, 2)
    }

    if (action === "save") {
      if (!labelsJson) return "Error: pass the labelsJson parameter when using action='save'."
      const updated = { ...existingLabels, ...JSON.parse(labelsJson) }
      fs.writeFileSync(labelsPath, JSON.stringify(updated, null, 2))

      // Updates GRAPH_REPORT.md without invoking an external LLM
      execSync(`graphify cluster-only ${outDir} --no-label`, { stdio: "pipe" })
      return `Success: ${Object.keys(JSON.parse(labelsJson)).length} labels saved to ${labelsPath}.`
    }

    return "Invalid action."
  },
})
