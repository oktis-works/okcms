#!/usr/bin/env python3
"""
Extração semântica de documentação (.md) e diagramas (.mmd) para o graph.json do graphify.

Lê todos os .md e .mmd do projeto, extrai:
  - Um nó por arquivo (file_type: document / diagram)
  - Um nó por seção/título markdown (H1-H3)
  - Um nó por subgrafo/nó de diagrama Mermaid
  - Links: arquivo 'contém' seção; seção 'implementa/especifica' código existente;
    diagrama 'referencia' funcionalidade; seção 'referencia' diagrama relacionado.

Grava o resultado em graphify-out/graph.json (acrescentando nós/links semânticos).
"""

import json
import re
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GRAPH_PATH = ROOT / "graphify-out" / "graph.json"

# ---------------------------------------------------------------------------
# 1. Carrega o grafo existente
# ---------------------------------------------------------------------------
with open(GRAPH_PATH, encoding="utf-8") as f:
    graph = json.load(f)

existing_ids = {n["id"] for n in graph["nodes"]}
existing_links = {(l["source"], l["target"], l["relation"]) for l in graph["links"]}

new_nodes = []
new_links = []

def node_id(text: str) -> str:
    """Gera ID determinístico e único no estilo do graphify."""
    base = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return f"doc_{base}"

def add_node(nid, label, ftype, source_file, source_location="L1", origin="semantic", extra=None):
    if nid in existing_ids:
        return
    node = {
        "id": nid,
        "label": label,
        "_origin": origin,
        "_ts_fields": {},
        "community": None,
        "community_name": None,
        "file_type": ftype,
        "metadata": extra or {},
        "norm_label": label.lower(),
        "source_file": str(source_file),
        "source_location": source_location,
    }
    graph["nodes"].append(node)
    existing_ids.add(nid)
    new_nodes.append(node)

def add_link(src, tgt, relation, src_file, src_loc="L1"):
    key = (src, tgt, relation)
    if key in existing_links:
        return
    link = {
        "source": src,
        "target": tgt,
        "relation": relation,
        "_origin": "semantic",
        "also_seen": [
            {
                "confidence": "EXTRACTED",
                "source_file": str(src_file),
                "source_location": src_loc,
            }
        ],
    }
    graph["links"].append(link)
    existing_links.add(key)
    new_links.append(link)

# ---------------------------------------------------------------------------
# 2. Mapeamento de seções de markdown → símbolos de código existentes
#    (para criar links de "implementa" / "especifica")
# ---------------------------------------------------------------------------
SECTION_TO_CODE = {
    # Autenticação
    "autenticação e sessão": "packages/cms/src/server/modules/auth.ts",
    "login com e-mail e senha": "packages/cms/src/server/modules/auth.ts",
    "logout": "packages/cms/src/server/modules/auth.ts",
    "refresh automático de access token": "packages/cms/src/server/modules/auth.ts",
    "csrf protection em mutações": "packages/cms/src/server/middleware/csrf.ts",
    "rate limit no endpoint de login": "packages/cms/src/server/utils/rate-limit.ts",
    "sessão via cookie httponly": "packages/cms/src/server/utils/cookies.ts",
    "proteção de rotas da api": "packages/cms/src/server/middleware/auth.ts",

    # Usuários
    "usuários, papéis e permissões": "packages/cms/src/server/modules/users.ts",
    "crud de usuários": "packages/cms/src/server/modules/users.ts",
    "ativação/desativação de usuário": "packages/cms/src/server/modules/users.ts",
    "papéis (roles) com nome, slug e permissões": "packages/cms/src/server/modules/users.ts",
    "atribuição e remoção de papéis a usuários": "packages/cms/src/server/modules/users.ts",
    "perfil do usuário logado": "packages/cms/src/server/modules/users.ts",

    # Conteúdo
    "conteúdo (posts, pages e custom post types)": "packages/cms/src/server/modules/content.ts",
    "criação de content types": "packages/cms/src/server/modules/content.ts",
    "crud de conteúdo": "packages/cms/src/server/modules/content.ts",
    "status do conteúdo: draft, published, trashed": "packages/cms/src/server/modules/content.ts",
    "publicação e despublicação": "packages/cms/src/server/modules/content.ts",
    "conteúdo singleton": "packages/cms/src/server/modules/content.ts",
    "conteúdo hierárquico": "packages/cms/src/server/modules/content.ts",
    "seo: título seo, descrição seo, imagem destacada": "packages/cms/src/server/modules/content.ts",
    "autor do conteúdo": "packages/cms/src/server/modules/content.ts",
    "slug automático a partir do título": "packages/cms/src/server/modules/content.ts",

    # Mídia
    "mídia": "packages/cms/src/server/modules/media.ts",
    "upload de arquivos": "packages/cms/src/server/modules/media.ts",
    "lista de mídia com paginação": "packages/cms/src/server/modules/media.ts",
    "edição de metadados da mídia": "packages/cms/src/server/modules/media.ts",
    "substituição do arquivo da mídia": "packages/cms/src/server/modules/media.ts",
    "exclusão de mídia": "packages/cms/src/server/modules/media.ts",
    "storage drivers configuráveis via admin": "packages/cms/src/server/services/storage.ts",
    "cálculo de bytes usados": "packages/cms/src/server/modules/media.ts",

    # Taxonomias
    "taxonomias (categorias e tags)": "packages/cms/src/server/modules/taxonomies.ts",
    "criação de taxonomias": "packages/cms/src/server/modules/taxonomies.ts",
    "taxonomias hierárquicas ou não hierárquicas": "packages/cms/src/server/modules/taxonomies.ts",
    "anexar taxonomia a um ou mais content types": "packages/cms/src/server/modules/taxonomies.ts",
    "crud de termos da taxonomia": "packages/cms/src/server/modules/taxonomies.ts",

    # Menus
    "menus": "packages/cms/src/server/modules/menus.ts",
    "criação de menus": "packages/cms/src/server/modules/menus.ts",
    "itens de menu": "packages/cms/src/server/modules/menus.ts",
    "ordenação de itens": "packages/cms/src/server/modules/menus.ts",
    "menu pode ter itens filhos": "packages/cms/src/server/modules/menus.ts",

    # Comentários
    "comentários": "packages/cms/src/server/modules/comments.ts",
    "listagem de comentários": "packages/cms/src/server/modules/comments.ts",
    "status do comentário: pending, approved, spam, trashed": "packages/cms/src/server/modules/comments.ts",
    "aprovação/reprovação de comentário": "packages/cms/src/server/modules/comments.ts",
    "marcação como spam": "packages/cms/src/server/modules/comments.ts",

    # Configurações
    "configurações (estilo wordpress options)": "packages/cms/src/server/modules/settings.ts",
    "tabela de configurações chave-valor": "packages/cms/src/server/modules/settings.ts",
    "grupos de configurações": "packages/cms/src/server/modules/settings.ts",
    "tipo do valor": "packages/cms/src/server/modules/settings.ts",
    "visibilidade": "packages/cms/src/server/modules/settings.ts",
    "atualização em lote": "packages/cms/src/server/modules/settings.ts",

    # Field Types
    "field types (field types / field type groups)": "packages/cms/src/server/modules/field-groups.ts",
    "field type groups": "packages/cms/src/server/modules/field-groups.ts",
    "regras de localização": "packages/cms/src/server/modules/field-groups.ts",
    "tipos de campo suportados": "packages/cms/src/server/modules/field-groups.ts",
    "configuração json schema por campo": "packages/cms/src/server/modules/field-groups.ts",
    "subcampos": "packages/cms/src/server/modules/field-groups.ts",
    "conditional logic": "packages/cms/src/server/modules/field-groups.ts",
    "armazenamento e valores": "packages/cms/src/server/modules/content.ts",
    "api e integração com editor": "packages/cms/src/server/modules/field-groups.ts",
    "extensibilidade via plugins": "packages/cms/src/server/plugins/hooks.ts",
    "fluxo completo no editor": "packages/cms/admin/src/components/content/DynamicFields.tsx",
    "buildpagedata": "packages/cms/src/server/page-data.ts",

    # i18n
    "internacionalização (i18n)": "packages/cms/src/server/modules/i18n.ts",
    "locales suportados": "packages/cms/src/server/modules/i18n.ts",
    "arquitetura de tradução": "packages/cms/src/server/modules/i18n.ts",
    "sistema de carregamento": "packages/cms/admin/src/hooks/useTranslation.tsx",
    "detecção e troca de locale": "packages/cms/src/server/modules/i18n.ts",
    "suporte rtl": "packages/cms/admin/src/components/providers/LocaleProvider.tsx",
    "formatação regional": "packages/cms/src/server/utils/translate.ts",
    "tradução de conteúdo": "packages/cms/src/server/modules/i18n-translations.ts",
    "tradução de strings de tema e plugin": "packages/cms/src/plugin-sdk/index.ts",
    "configuração de locale do site": "packages/cms/src/server/modules/settings.ts",

    # Temas
    "temas": "packages/cms/src/server/modules/themes.ts",
    "listagem de temas instalados": "packages/cms/src/server/modules/themes.ts",
    "ativar/desativar tema": "packages/cms/src/server/modules/themes.ts",
    "tema ativo define a renderização": "packages/cms/src/server/modules/ssr.ts",
    "configuração do tema": "packages/cms/src/server/modules/themes.ts",
    "preview do tema com token": "packages/cms/src/server/modules/ssr.ts",
    "build do tema": "packages/cms/src/server/theme-runtime.ts",
    "ssr dual-mode": "packages/cms/src/server/modules/ssr.ts",

    # Plugins
    "plugins": "packages/cms/src/server/modules/plugins.ts",
    "listagem de plugins instalados": "packages/cms/src/server/modules/plugins.ts",
    "instalar plugin": "packages/cms/src/server/modules/plugins.ts",
    "ativar/desativar plugin": "packages/cms/src/server/modules/plugins.ts",
    "declaração de compatibilidade": "packages/cms/src/server/modules/plugins.ts",
    "dependências entre plugins": "packages/cms/src/server/modules/plugins.ts",
    "admin bundles": "packages/cms/src/server/modules/plugin-system.ts",
    "slots declarativos": "packages/cms/src/server/modules/plugin-system.ts",

    # Webhooks
    "webhooks": "packages/cms/src/server/modules/webhooks.ts",
    "criação de webhooks": "packages/cms/src/server/modules/webhooks.ts",
    "eventos": "packages/cms/src/server/modules/webhooks.ts",
    "auth types": "packages/cms/src/server/modules/webhooks.ts",
    "disparo assíncrono via fila": "packages/cms/src/server/jobs/index.ts",
    "registro de tentativa e resposta": "packages/cms/src/server/modules/webhooks.ts",

    # API Keys
    "api keys": "packages/cms/src/server/modules/api-keys.ts",
    "criação de chave de api": "packages/cms/src/server/modules/api-keys.ts",
    "nome da chave, usuário dono, expiração": "packages/cms/src/server/modules/api-keys.ts",
    "valor da chave retornado apenas uma vez": "packages/cms/src/server/modules/api-keys.ts",
    "revogação de chave": "packages/cms/src/server/modules/api-keys.ts",

    # Dashboard
    "dashboard": "packages/cms/src/server/modules/dashboard.ts",
    "widget at a glance": "packages/cms/src/server/modules/dashboard.ts",
    "widget quick draft": "packages/cms/src/server/modules/dashboard.ts",
    "widget activity": "packages/cms/src/server/modules/dashboard.ts",

    # Revisions
    "revisions": "packages/cms/src/server/modules/revisions.ts",
    "auto-save": "packages/cms/src/server/modules/revisions.ts",
    "publish/unpublish": "packages/cms/src/server/modules/revisions.ts",
    "diff": "packages/cms/src/server/modules/revisions.ts",
    "retenção": "packages/cms/src/server/modules/revisions.ts",

    # Scheduling
    "scheduled publishing": "packages/cms/src/server/modules/scheduling.ts",
    "pg-boss job": "packages/cms/src/server/jobs/index.ts",

    # Preview
    "preview / draft mode": "packages/cms/src/server/modules/ssr.ts",
    "preview token": "packages/cms/src/server/modules/ssr.ts",

    # Sitemap/SEO
    "sitemap & robots": "packages/cms/src/server/modules/seo.ts",
    "endpoints públicos": "packages/cms/src/server/modules/seo.ts",
    "hreflang": "packages/cms/src/server/modules/seo.ts",
    "geração do sitemap": "packages/cms/src/server/modules/seo.ts",
    "geração do robots.txt": "packages/cms/src/server/modules/seo.ts",
    "job de geração": "packages/cms/src/server/jobs/index.ts",
    "ping para search engines": "packages/cms/src/server/modules/seo.ts",

    # Jobs
    "jobs / filas": "packages/cms/src/server/jobs/index.ts",
    "filas": "packages/cms/src/server/jobs/index.ts",
    "jobs recorrentes": "packages/cms/src/server/jobs/index.ts",

    # Auth - mais específico
    "usuários, papéis e permissões": "packages/cms/src/server/modules/users.ts",

    # Audit
    "auditoria": "packages/cms/src/server/modules/audit.ts",
    "logs": "packages/cms/src/server/utils/logger.ts",
    "audit logs": "packages/cms/src/server/modules/audit.ts",
}

# ---------------------------------------------------------------------------
# 3. Processa arquivos .md
# ---------------------------------------------------------------------------
def process_md(path: Path):
    text = path.read_text(encoding="utf-8", errors="replace")
    rel = path.relative_to(ROOT)
    file_nid = node_id(f"file:{rel}")
    add_node(file_nid, f"{rel}", "document", rel, "L1")

    # H1 / H2 / H3 headers
    for m in re.finditer(r"^(#{1,3})\s+(.+)$", text, re.MULTILINE):
        level = len(m.group(1))
        title = m.group(2).strip()
        sec_nid = node_id(f"{rel}#{title}")
        add_node(sec_nid, title, "document", rel, f"L{text[:m.start()].count(chr(10))+1}")
        add_link(file_nid, sec_nid, "contains", rel, "L1")

        # Link seção → código existente
        key = title.lower()
        for k, code_path in SECTION_TO_CODE.items():
            if k in key:
                code_nid = node_id(f"code:{code_path}")
                # Só cria link se o nó de código já existe no grafo
                if code_nid in existing_ids:
                    add_link(sec_nid, code_nid, "especifica", rel, "L1")
                break

# ---------------------------------------------------------------------------
# 4. Processa arquivos .mmd (Mermaid)
# ---------------------------------------------------------------------------
def process_mmd(path: Path):
    text = path.read_text(encoding="utf-8", errors="replace")
    rel = path.relative_to(ROOT)
    file_nid = node_id(f"file:{rel}")
    add_node(file_nid, f"{rel}", "diagram", rel, "L1")

    # Extrai nós do diagrama (estilos flowchart TD/TB/erDiagram)
    # Nós: ID["label"] ou ID(("label")) ou ID["🔐 Texto"]
    node_pattern = re.compile(r"^(\w+)\s*[\(\[][^\[\]]*[\]\)]", re.MULTILINE)
    for m in node_pattern.finditer(text):
        n_id = m.group(1)
        # Tenta extrair o label entre aspas/parenteses
        label_match = re.search(r'\[(.+)\]|\((.+)\)', m.group(0))
        label = label_match.group(1) or label_match.group(2) if label_match else n_id
        label = label.strip().replace('"', '')
        diagram_nid = node_id(f"{rel}:{n_id}")
        add_node(diagram_nid, label, "diagram", rel, f"L{text[:m.start()].count(chr(10))+1}")
        add_link(file_nid, diagram_nid, "contains", rel, "L1")

    # Extrai subgrafos
    for m in re.finditer(r"^subgraph\s+(.+)$", text, re.MULTILINE | re.IGNORECASE):
        sub_name = m.group(1).strip().strip('"')
        sub_nid = node_id(f"{rel}:subgraph:{sub_name}")
        add_node(sub_nid, sub_name, "diagram", rel, f"L{text[:m.start()].count(chr(10))+1}")
        add_link(file_nid, sub_nid, "contains", rel, "L1")

    # Conecta diagrama ao módulo de código equivalente (pelo nome do arquivo)
    mmd_name = rel.stem.lower()
    code_map = {
        "autenticacao": "packages/cms/src/server/modules/auth.ts",
        "conteudo": "packages/cms/src/server/modules/content.ts",
        "midia": "packages/cms/src/server/modules/media.ts",
        "comentarios": "packages/cms/src/server/modules/comments.ts",
        "configuracoes": "packages/cms/src/server/modules/settings.ts",
        "field-types": "packages/cms/src/server/modules/field-groups.ts",
        "tema": "packages/cms/src/server/modules/themes.ts",
        "plugin": "packages/cms/src/server/modules/plugins.ts",
        "webhooks": "packages/cms/src/server/modules/webhooks.ts",
        "api-keys": "packages/cms/src/server/modules/api-keys.ts",
        "dashboard": "packages/cms/src/server/modules/dashboard.ts",
        "arquitetura": "packages/cms/src/server/modules/api.ts",
        "comunicacao-backend-frontend": "packages/cms/src/server/modules/api.ts",
        "der-banco": "packages/cms/src/server/db/schema.ts",
        "i18n": "packages/cms/src/server/modules/i18n.ts",
        "sitemap-robots": "packages/cms/src/server/modules/seo.ts",
    }
    code_path = code_map.get(mmd_name)
    if code_path:
        code_nid = node_id(f"code:{code_path}")
        if code_nid in existing_ids:
            add_link(file_nid, code_nid, "especifica", rel, "L1")

# ---------------------------------------------------------------------------
# 5. Executa
# ---------------------------------------------------------------------------
md_files = sorted(ROOT.glob("*.md")) + sorted((ROOT / "docs").glob("**/*.md"))
mmd_files = sorted((ROOT / "diagramas").glob("*.mmd"))

for md in md_files:
    process_md(md)

for mmd in mmd_files:
    process_mmd(mmd)

# ---------------------------------------------------------------------------
# 6. Atualiza metadados do grafo e grava
# ---------------------------------------------------------------------------
graph["graph"]["semantic_docs_extracted"] = True
graph["graph"]["semantic_nodes"] = len(new_nodes)
graph["graph"]["semantic_links"] = len(new_links)

with open(GRAPH_PATH, "w", encoding="utf-8") as f:
    json.dump(graph, f, ensure_ascii=False, indent=1)

print(f"Nós semânticos adicionados: {len(new_nodes)}")
print(f"Links semânticos adicionados: {len(new_links)}")
print(f"Total nós no grafo: {len(graph['nodes'])}")
print(f"Total links no grafo: {len(graph['links'])}")
print("Grafo atualizado em", GRAPH_PATH)
