"""Sella y verifica el paquete de Plaza que viaja entre trabajos de Actions.

sellar DIR           escribe DIR/paquete.sha256 con el hash de cada archivo.
verificar DIR SHA    exige la misma lista de archivos, los mismos hashes,
                     index.html y revision.txt igual a SHA.
"""
import hashlib
import sys
from pathlib import Path

MANIFIESTO = 'paquete.sha256'
REQUERIDOS = ('index.html', 'revision.txt')


def hashes(sitio):
    archivos = (p for p in sitio.rglob('*') if p.is_file() and p != sitio / MANIFIESTO)
    return dict(sorted(
        (p.relative_to(sitio).as_posix(), hashlib.sha256(p.read_bytes()).hexdigest())
        for p in archivos))


def faltantes(sitio):
    return [r for r in REQUERIDOS if not (sitio / r).is_file()]


def sellar(sitio):
    if falta := faltantes(sitio):
        return f'Falta en el paquete: {", ".join(falta)}'
    lineas = [f'{h}  {ruta}' for ruta, h in hashes(sitio).items()]
    (sitio / MANIFIESTO).write_text('\n'.join(lineas) + '\n')


def verificar(sitio, sha):
    manifiesto = sitio / MANIFIESTO
    if not manifiesto.is_file():
        return f'Falta {MANIFIESTO}'
    esperado = dict(reversed(l.split('  ', 1)) for l in manifiesto.read_text().splitlines())
    actual = hashes(sitio)
    errores = [f'Falta en el paquete: {r}' for r in faltantes(sitio)]
    errores += [f'Distinto o ausente: {r}' for r in sorted(esperado) if actual.get(r) != esperado[r]]
    errores += [f'No estaba al sellar: {r}' for r in sorted(set(actual) - set(esperado))]
    if (sitio / 'revision.txt').is_file() and (sitio / 'revision.txt').read_text().strip() != sha:
        errores.append(f'El paquete trae otra revisión, se esperaba {sha}')
    return '\n'.join(errores) or None


def main(argv):
    if len(argv) == 2 and argv[0] == 'sellar':
        error = sellar(Path(argv[1]))
    elif len(argv) == 3 and argv[0] == 'verificar':
        error = verificar(Path(argv[1]), argv[2])
    else:
        error = __doc__
    if error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
