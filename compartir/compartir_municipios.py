"""Tarjeta de cada municipio al compartir su enlace: m/<nombre>-<código INE>.html y m/<código INE>.png (1200 × 630) para los 8.132 municipios.

WhatsApp, LinkedIn o X no ejecutan JavaScript: solo ven el título, el texto y la imagen que lleva escritos la dirección que se comparte. Cada página de
m/ lleva los de su municipio y abre su ficha en municipio.html. No calcula ninguna cifra: lee assets/municipios.js y municipio.html de la web ya generada.
En el repositorio público se ejecuta al publicar, y así esas 16.264 piezas no se versionan. Sin red.

Uso: python compartir_municipios.py CARPETA_WEB [--solo 46250,16078]
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import unicodedata
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ALCANCE_TERRITORIAL = "municipios"
FUENTES = Path(__file__).resolve().parent / "compartir_fuentes"
MARINO, AZUL, CLARO, GRIS, TIERRA, BORDE = "#051C2C", "#00A9F4", "#9CC3FF", "#C9D6E2", "#1B3547", "#3A5468"
SIN_PRECIO = "El Ministerio no publica el precio de compra de este municipio"
SIN_ALQUILER = "Hay menos de 30 alquileres declarados, muy pocos para un dato fiable"
e = html.escape


def n(x: float, dec: int = 0) -> str:
    """Número en español, igual que en la ficha: los miles, con punto; los decimales, con coma."""
    return f"{x:,.{dec}f}".translate(str.maketrans(",.", ".,"))


def ruta(m: dict) -> str:
    """Nombre legible y código INE, que evita repetidos. sitio_app.js hace la misma cuenta y tests/v19/test_compartir.py comprueba que coinciden."""
    x = "".join(c for c in unicodedata.normalize("NFD", m["n"].split("/")[0].lower()) if not "\u0300" <= c <= "\u036f")
    return re.sub(r"[^a-z0-9]+", "-", x).strip("-") + "-" + m["c"]


def textos(m: dict) -> tuple[str, str]:
    """Título y texto de la tarjeta; si falta un dato, lo dice."""
    nom, anios, parte = m["n"].split("/")[0], m["anios_renta"], m["alquiler_sobre_renta_pct"]
    if anios is not None and parte is not None:
        return (f"{nom}: comprar cuesta {n(anios, 1)} años de renta y alquilar se lleva el {n(parte)} %",
                f"{n(m['valor_tasado'])} € por m² al comprar y {n(m['alquiler_m2'], 1)} € por m² al mes de alquiler en los contratos en vigor. Datos oficiales.")
    if parte is not None:
        return (f"{nom}: alquilar se lleva el {n(parte)} % de la renta media de un hogar", f"{n(m['alquiler_m2'], 1)} € por m² al mes en los contratos en vigor. {SIN_PRECIO}.")
    return f"La vivienda en {nom}, con datos oficiales", f"No hay un precio fiable de compra ni de alquiler. {SIN_ALQUILER}, y el Ministerio no publica el precio de compra."


def bloques(m: dict) -> list[tuple[str, str, str]]:
    """Lo que lleva la imagen: cifra (vacía si falta), explicación y detalle."""
    tipo, r = "una casa" if m["casa"] else "un piso", []
    if m["anios_renta"] is not None:
        r.append((f"{n(m['anios_renta'], 1)} años", "de la renta bruta media de un hogar cuesta comprar una vivienda de 90 m²", f"{n(m['valor_tasado'])} € por m²"))
    if m["alquiler_sobre_renta_pct"] is not None:
        r.append((f"{n(m['alquiler_sobre_renta_pct'])} %", f"de la renta neta media de un hogar se va en alquilar {tipo} de 90 m²", f"{n(m['alquiler_m2'], 1)} € por m² al mes en los contratos en vigor"))
    if not r and m["no_principales_pct"] is not None:
        r.append((f"{n(m['no_principales_pct'])} %", "de las viviendas no es residencia habitual", "Censo de 2021"))
    if m["anios_renta"] is None:
        r.append(("", "Compra: sin dato", SIN_PRECIO))
    if m["alquiler_sobre_renta_pct"] is None:
        r.append(("", "Alquiler: sin dato", SIN_ALQUILER))
    return r


# ------------------------------------------------------------------ imagen
@lru_cache(None)
def letra(nombre: str, cuerpo: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FUENTES / f"{nombre}.ttf"), cuerpo)


def lineas(tx: str, f: ImageFont.FreeTypeFont, ancho: int) -> list[str]:
    r = [""]
    for p in tx.split(" "):
        x = f"{r[-1]} {p}".strip()
        if r[-1] and f.getlength(x) > ancho:
            r.append(p)
        else:
            r[-1] = x
    return r


def fondo(paths: dict, caja: list) -> Image.Image:
    """Mapa de provincias, dibujado una vez al triple de tamaño y reducido."""
    k, x0, y0 = 3 * ESCALA, 3 * MAPA[0], 3 * MAPA[1]
    g = Image.new("RGB", (3600, 1890), MARINO)
    d = ImageDraw.Draw(g)
    for p in paths.values():
        for sub in p.split("M")[1:]:
            xy = [float(v) for v in re.findall(r"-?[\d.]+", sub)]
            pts = [(x0 + k * a, y0 + k * b) for a, b in zip(xy[::2], xy[1::2])]
            d.polygon(pts, fill=TIERRA)
            d.line([*pts, pts[0]], fill=BORDE, width=3)
    d.rectangle([x0 + k * caja[0], y0 + k * caja[1], x0 + k * (caja[0] + caja[2]), y0 + k * (caja[1] + caja[3])], outline=BORDE, width=3)
    return g.resize((1200, 630), Image.LANCZOS)


MAPA, ESCALA, ANCHO = (690, 70), 0.88, 590


def imagen(base: Image.Image, m: dict, prov: str) -> Image.Image:
    g = base.copy()
    d = ImageDraw.Draw(g)
    x, y = MAPA[0] + ESCALA * m["mapa_x"], MAPA[1] + ESCALA * m["mapa_y"]
    d.ellipse([x - 17, y - 17, x + 17, y + 17], outline="#FFFFFF", width=3)
    d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=AZUL)
    cuerpo = next((c for c in range(76, 43, -4) if len(lineas(m["n"], letra("SourceSerif4-SemiBold", c), ANCHO)) == 1), 44)
    f, y = letra("SourceSerif4-SemiBold", cuerpo), 46
    for t in lineas(m["n"], f, ANCHO)[:2]:
        d.text((60, y), t, "#FFFFFF", f)
        y += round(cuerpo * 1.12)
    y += 12
    d.text((60, y), prov, CLARO, letra("Inter-SemiBold", 24))
    y += 58
    for cifra, tx, det in bloques(m):
        if cifra:
            d.text((60, y), cifra, AZUL, letra("SourceSerif4-SemiBold", 78))
            y += 94
            for t in lineas(f"{tx}. {det}.", letra("Inter-SemiBold", 24), ANCHO):
                d.text((60, y), t, "#FFFFFF", letra("Inter-SemiBold", 24))
                y += 32
        else:
            d.text((60, y), tx, "#FFFFFF", letra("Inter-SemiBold", 26))
            y += 36
            for t in lineas(det + ".", letra("Inter-Regular", 22), ANCHO):
                d.text((60, y), t, GRIS, letra("Inter-Regular", 22))
                y += 29
        y += 18
    assert y < 640, f"{m['n']}: el texto no cabe"
    d.text((690, 536), "¿Y en tu municipio?", "#FFFFFF", letra("Inter-SemiBold", 28))
    d.text((690, 576), "Datos oficiales de 2021 a 2026", GRIS, letra("Inter-Regular", 20))
    return g


# ------------------------------------------------------------------ página
def pagina(m: dict, web: str, marca: str) -> str:
    t, x = textos(m)
    dire, img, ficha = f"{web}m/{ruta(m)}.html", f"{web}m/{m['c']}.png", f"../municipio.html?m={m['c']}"
    alt = f"{m['n']}. " + " ".join(f"{a} {b}. {c}.".strip() for a, b, c in bloques(m))
    return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{e(t)}</title>
<meta name="description" content="{e(x)}"><meta name="robots" content="noindex">
<meta property="og:type" content="article"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="{e(marca)}"><meta property="og:title" content="{e(t)}"><meta property="og:description" content="{e(x)}">
<meta property="og:url" content="{dire}"><meta property="og:image" content="{img}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{e(alt)}">
<meta name="twitter:card" content="summary_large_image"><script>location.replace("{ficha}")</script></head>
<body><h1>{e(t)}</h1><p>{e(x)}</p><p><a href="{ficha}">Ver la ficha de {e(m['n'])}</a></p></body></html>
"""


# ------------------------------------------------------------------ todo
def lee(carpeta: Path) -> tuple[list[dict], dict, str, str]:
    """Municipios, mapa, dirección de la web y nombre del estudio."""
    d = json.loads((carpeta / "assets/municipios.js").read_text(encoding="utf-8").removeprefix("window.MUNICIPIOS=").rstrip().removesuffix(";"))
    h = (carpeta / "municipio.html").read_text(encoding="utf-8")
    casa = set(d["casa"])
    ms = [{**dict(zip(d["k"], f)), "casa": f[0] in casa} for f in d["m"]]
    meta = lambda x: html.unescape(re.search(x, h)[1])
    return ms, json.loads(meta(r'(?s)id="mu-datos">(.*?)</script>')), meta(r'rel="canonical" href="(.*?)municipio\.html"'), meta(r'og:site_name" content="(.*?)"')


def provincia(m: dict, mapa: dict) -> str:
    p = mapa["prov"][m["c"][:2]][0]
    return (p if m["c"][:2] in ("07", "51", "52") else f"Provincia de {p}") + f" · {n(m['poblacion'])} habitante" + ("" if m["poblacion"] == 1 else "s")


def _prepara(*a) -> None:
    global _V
    carpeta, mapa, web, marca = a
    base = fondo(mapa["paths"], mapa["caja"])
    # una sola paleta para todas, sacada de una tarjeta de prueba con todos los colores del texto: cuantizar cada imagen triplica el tiempo
    prueba = {"n": "Municipio", "c": "00000", "casa": False, "anios_renta": None, "alquiler_sobre_renta_pct": None, "no_principales_pct": 50, "mapa_x": 200, "mapa_y": 200}
    _V = (carpeta, mapa, web, marca, base, imagen(base, prueba, "Provincia").quantize(32, dither=Image.Dither.NONE))


def _uno(m: dict) -> None:
    carpeta, mapa, web, marca, base, paleta = _V
    (carpeta / f"m/{ruta(m)}.html").write_text(pagina(m, web, marca), encoding="utf-8")
    imagen(base, m, provincia(m, mapa)).quantize(palette=paleta, dither=Image.Dither.NONE).save(carpeta / f"m/{m['c']}.png")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("web", type=Path)
    ap.add_argument("--solo", default="", help="códigos INE separados por comas")
    a = ap.parse_args()
    ms, *resto = lee(a.web)
    if a.solo:
        ms = [m for m in ms if m["c"] in a.solo.split(",")]
    (a.web / "m").mkdir(exist_ok=True)
    with Pool(os.cpu_count(), _prepara, (a.web, *resto)) as p:
        for _ in p.imap_unordered(_uno, ms, 50):
            pass
    print(f"{len(ms)} municipios en {a.web / 'm'}")


if __name__ == "__main__":
    main()
