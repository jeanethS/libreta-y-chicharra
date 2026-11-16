import argparse
import os
import sys

from chicharra.pey import Pey, PeyError
from chicharra.server import main


def alta_cuenta(argv):
    p = argparse.ArgumentParser(prog="chicharra alta-cuenta")
    p.add_argument("--alias", required=True)
    p.add_argument("--name", required=True)
    p.add_argument("--clabe", required=True)
    p.add_argument("--entity", required=True, choices=["PERSON", "BUSINESS"])
    a = p.parse_args(argv)
    try:
        pey = Pey(os.environ.get("PEY_API_KEY", ""), base_url=os.environ.get("PEY_BASE_URL", "https://api.pey.mx"))
        r = pey.alta_cuenta(alias=a.alias, name=a.name, clabe=a.clabe, entity=a.entity)
    except PeyError as exc:
        sys.exit(f"error: {exc.message}")
    print(f"id: {r.get('id')}")
    print(f"codiStatus: {r.get('codiStatus')}")


if __name__ == "__main__":
    if sys.argv[1:2] == ["alta-cuenta"]:
        alta_cuenta(sys.argv[2:])
    else:
        main()
