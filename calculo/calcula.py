"""Cálculo de las cifras centrales del estudio «Vivienda en España».

Recalcula, a partir de los ficheros de datos/ y sin conexión:
  1. el déficit de viviendas de 2021-2025 (hogares nuevos menos viviendas terminadas);
  2. la producción anual que cierra la brecha a 1 de enero de 2041, constante y con subida gradual;
  3. el año de cierre si la producción sube al triple, y cuántas combinaciones de supuestos no cierran a tiempo.
Después compara cada resultado con la cifra publicada (publicado.csv) y termina con error si alguno no coincide.

Uso: python3 calcula.py        (solo biblioteca estándar, Python 3.9 o posterior)
"""
import csv
import sys
from pathlib import Path

DATOS = Path(__file__).resolve().parent / "datos"
INICIO, FIN = 2026, 2040          # años de producción; la brecha se mide a 1 de enero del año siguiente
RAMPA = (2027, 2031)              # producción actual hasta 2027; subida lineal; nivel objetivo desde 2031


def leer(nombre):
    with open(DATOS / nombre, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def nivel(anio, actual, objetivo, gradual):
    if not gradual:
        return objetivo
    ini, fin = RAMPA
    return actual + (objetivo - actual) * min(1.0, max(0.0, (anio - ini) / (fin - ini)))


def cierre(brecha, hogares, reposicion, produccion):
    """Primer año a cuyo 1 de enero la brecha está cerrada (None si no lo está en 2041) y brecha que queda."""
    for anio in range(INICIO, FIN + 1):
        brecha += hogares[anio] + reposicion - produccion(anio)
        if brecha <= 1e-6:
            return anio + 1, 0.0
    return None, brecha


def calcular():
    # --- datos de partida
    ecp = {r["periodo"]: float(r["hogares"]) for r in leer("hogares_ecp.csv")}
    proy = {int(r["anio"]): float(r["hogares"]) for r in leer("proyeccion_hogares.csv")}
    ter = {int(r["anio"]): (float(r["libres"]), float(r["protegidas"])) for r in leer("viviendas_terminadas.csv")}
    comp = {r["componente"]: {k: float(r[k]) for k in ("min", "central", "max") if r[k]} for r in leer("componentes_estimados.csv")}
    variantes = [float(r["hogares_nuevos"]) - float(r["viviendas_terminadas"]) for r in leer("variantes_deficit.csv")]
    hogares = {a: proy[a + 1] - proy[a] for a in range(INICIO, FIN + 1)}
    res = {}

    # --- 1. déficit 2021-2025, sin descontar las viviendas que desaparecen
    res["deficit_min"], res["deficit_max"] = min(variantes), max(variantes)
    res["deficit_central"] = (min(variantes) + max(variantes)) / 2
    terminadas = sum(sum(ter[a]) for a in range(2021, 2026))
    res["deficit_ecp"] = ecp["2026T1"] - ecp["2021T1"] - terminadas

    # --- 2. brecha de partida a 1-1-2026: déficit con bajas + emancipación retrasada + hogares del último trimestre de 2025
    protegidas = sum(ter[a][1] for a in range(2021, 2026))
    trimestre = ecp["2026T1"] - ecp["2025T4"]
    # las protegidas ya cuentan como oferta: el central promedia las variantes con y sin ellas, y el máximo no las incluía
    descuento = {"min": 0.0, "central": protegidas / 2, "max": protegidas}
    brecha = {s: comp["deficit_con_bajas"][s] + comp["emancipacion_retrasada"][s] + trimestre - descuento[s] for s in descuento}
    reposicion = comp["reposicion_anual"]["central"]
    actual = (sum(ter[2024]) + sum(ter[2025])) / 2
    res["produccion_actual"], res["brecha_inicial"] = actual, brecha["central"]

    # --- 3. producción que cierra la brecha central a 1-1-2041
    n = FIN - INICIO + 1
    necesidad = brecha["central"] + sum(hogares.values()) + reposicion * n
    res["produccion_constante_2041"] = necesidad / n
    peso = sum(nivel(a, 0.0, 1.0, True) for a in hogares)      # años equivalentes al nivel objetivo
    res["produccion_gradual_2041"] = (necesidad - actual * (n - peso)) / peso
    res["veces_la_actual"] = res["produccion_gradual_2041"] / actual

    # --- 4. calendario con el triple gradual, brecha al ritmo actual y rejilla de supuestos
    triple = lambda a: nivel(a, actual, 3 * actual, True)
    res["cierre_triple_gradual"] = cierre(brecha["central"], hogares, reposicion, triple)[0]
    res["brecha_2041_ritmo_actual"] = cierre(brecha["central"], hogares, reposicion, lambda a: actual)[1]
    rejilla = [(fh, fr, s) for fh in (0.8, 1.0, 1.2) for fr in (1.0, 3.0, 5.0) for s in brecha]
    titular = lambda a: nivel(a, actual, res["produccion_gradual_2041"], True)
    sin = lambda prod: 100 * sum(cierre(brecha[s], {a: h * fh for a, h in hogares.items()}, reposicion * fr, prod)[0] is None
                                 for fh, fr, s in rejilla) / len(rejilla)
    res["pct_sin_cierre_triple"], res["pct_sin_cierre_titular"] = sin(triple), sin(titular)
    return res


def main():
    res, fallos = calcular(), 0
    print(f"{'Cifra':<70}{'calculado':>14}{'publicado':>14}")
    for r in leer("../publicado.csv"):
        v, p, tol = res[r["clave"]], float(r["valor"]), float(r["tolerancia"])
        ok = abs(v - p) <= tol
        fallos += not ok
        print(f"{r['cifra']:<70}{v:>14,.2f}{p:>14,.2f}  {'coincide' if ok else 'NO COINCIDE'}")
    print("Todas las cifras coinciden con lo publicado." if not fallos else f"{fallos} cifras no coinciden.")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
