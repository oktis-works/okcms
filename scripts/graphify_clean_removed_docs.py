#!/usr/bin/env python3
"""Remove do graph.json os nós e links semânticos dos arquivos .md excluídos."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAPH_PATH = ROOT / "graphify-out" / "graph.json"

REMOVED_FILES = {
    "IMPLEMENTATION_CHECKLIST.md",
    "IMPLEMENTATION_GAPS.md",
    "IMPLEMENTATION_PLAN.md",
    "IMPLEMENTATION_PLAN_DETAILED.md",
    "PENDING_IMPLEMENTATION.md",
    "TASKS.md",
    "DEPENDENCIES_REPORT.md",
}

with open(GRAPH_PATH, encoding="utf-8") as f:
    graph = json.load(f)

# Identificar nós a remover (semânticos de documentos excluídos)
nodes_to_remove = set()
for n in graph["nodes"]:
    src = n.get("source_file", "")
    origin = n.get("_origin")
    if origin == "semantic" and n.get("file_type") == "document":
        # source_file é o caminho relativo, ex: "IMPLEMENTATION_CHECKLIST.md"
        fname = src.split("/")[-1]
        if fname in REMOVED_FILES:
            nodes_to_remove.add(n["id"])

print(f"Nós a remover: {len(nodes_to_remove)}")
for nid in sorted(nodes_to_remove):
    print(f"  {nid}")

# Remover nós
graph["nodes"] = [n for n in graph["nodes"] if n["id"] not in nodes_to_remove]

# Remover links que envolvem esses nós
original_links = len(graph["links"])
graph["links"] = [
    l for l in graph["links"]
    if l["source"] not in nodes_to_remove and l["target"] not in nodes_to_remove
]
removed_links = original_links - len(graph["links"])
print(f"\nLinks removidos: {removed_links}")
print(f"Links restantes: {len(graph['links'])}")

# Atualizar contadores semânticos
graph["graph"]["semantic_nodes"] = max(0, graph["graph"].get("semantic_nodes", 0) - len(nodes_to_remove))
graph["graph"]["semantic_links"] = max(0, graph["graph"].get("semantic_links", 0) - removed_links)

with open(GRAPH_PATH, "w", encoding="utf-8") as f:
    json.dump(graph, f, ensure_ascii=False, indent=1)

print(f"\nTotal nós no grafo: {len(graph['nodes'])}")
print(f"Total links no grafo: {len(graph['links'])}")
print("Grafo limpo com sucesso.")
