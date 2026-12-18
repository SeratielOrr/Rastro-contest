# T03 · Cuenta tokens con un tokenizador local (tiktoken o200k_base y cl100k_base). El tokenizador de Savant no es público:
# el factor de calibración sale de la única petición real conocida (L de 10,000: 1,031,333 tokens de entrada, comparacion-largo-corto.json).
# Uso: python mins/escala/tokens.py  → imprime JSON
import json, os, sys, tiktoken
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "salidas", "ledger")
out = {}
for enc in ["o200k_base", "cl100k_base"]:
    e = tiktoken.get_encoding(enc)
    out[enc] = {f: len(e.encode(open(os.path.join(d, f), encoding="utf-8").read(), disallowed_special=())) for f in sorted(os.listdir(d)) if f.endswith(".txt")}
print(json.dumps(out, indent=1))