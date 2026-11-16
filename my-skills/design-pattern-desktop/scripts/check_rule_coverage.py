#!/usr/bin/env python3
"""Verifica a rastreabilidade regra de negócio -> teste.

Cada regra `RN-xxx` em docs/BUSINESS_RULES.md precisa aparecer no NOME de pelo
menos um teste:
  - Rust: nome da função, ex.: fn rn_004_bloqueia_apos_cinco_tentativas()
  - TS/TSX: título em it()/test()/describe(), ex.: it('RN-004: ...')

Regras com [ADIADA] ou [DEFERRED] na mesma linha são ignoradas.
Saída com código 1 se houver regra sem teste (útil para CI).

Uso:
  python scripts/check_rule_coverage.py \
    --rules docs/BUSINESS_RULES.md \
    --tests src-tauri/src src-tauri/tests src
"""
import argparse
import re
import sys
from pathlib import Path

RULE_ID = re.compile(r"\bRN-(\d{3})\b")
TEST_ID = re.compile(r"(?<![A-Za-z0-9])rn[-_](\d{3})(?!\d)", re.IGNORECASE)
RUST_FN = re.compile(r"^\s*(?:pub\s+)?(?:async\s+)?fn\s+\w+")
TS_TEST = re.compile(r"\b(?:it|test|describe)(?:\.\w+)*\s*\(")
SKIP_DIRS = {"node_modules", "target", ".git", "dist", "build", "coverage"}
EXTS = {".rs", ".ts", ".tsx"}


def load_rules(path: Path):
    active, deferred = set(), set()
    for line in path.read_text(encoding="utf-8").splitlines():
        ids = set(RULE_ID.findall(line))
        if not ids:
            continue
        if "[ADIADA]" in line or "[DEFERRED]" in line:
            deferred |= ids
        else:
            active |= ids
    # um ID marcado como adiado em qualquer linha de definição não conta como ativo
    active -= deferred
    return {f"RN-{i}" for i in active}, {f"RN-{i}" for i in deferred}


def iter_files(roots):
    for root in roots:
        p = Path(root)
        if p.is_file() and p.suffix in EXTS:
            yield p
        elif p.is_dir():
            for f in p.rglob("*"):
                if f.suffix in EXTS and not (set(f.parts) & SKIP_DIRS):
                    yield f


def find_covered(roots):
    covered = {}
    for f in iter_files(roots):
        is_rust = f.suffix == ".rs"
        try:
            lines = f.read_text(encoding="utf-8", errors="ignore").splitlines()
        except OSError:
            continue
        for n, line in enumerate(lines, 1):
            matcher = RUST_FN if is_rust else TS_TEST
            if not matcher.search(line):
                continue
            for i in TEST_ID.findall(line):
                covered.setdefault(f"RN-{i}", []).append(f"{f}:{n}")
    return covered


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rules", default="docs/BUSINESS_RULES.md")
    ap.add_argument("--tests", nargs="+", default=["src-tauri/src", "src-tauri/tests", "src"])
    args = ap.parse_args()

    rules_path = Path(args.rules)
    if not rules_path.is_file():
        print(f"ERRO: arquivo de regras não encontrado: {rules_path}", file=sys.stderr)
        return 2

    active, deferred = load_rules(rules_path)
    if not active:
        print(f"ERRO: nenhuma regra RN-xxx ativa encontrada em {rules_path}", file=sys.stderr)
        return 2

    covered = find_covered(args.tests)
    missing = sorted(r for r in active if r not in covered)
    unknown = sorted(r for r in covered if r not in active and r not in deferred)

    print(f"Regras ativas: {len(active)} | com teste: {len(active) - len(missing)} | sem teste: {len(missing)}")
    for r in sorted(active):
        mark = "OK " if r in covered else "FALTA"
        where = f"  ({len(covered[r])} teste(s))" if r in covered else ""
        print(f"  [{mark}] {r}{where}")
    if deferred:
        print(f"Adiadas (ignoradas): {', '.join(sorted(deferred))}")
    if unknown:
        print(f"AVISO: testes citam IDs que não existem nas regras: {', '.join(unknown)}")

    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
