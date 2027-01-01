# Runs on the server. Adds or removes the website in Traefik's file, and touches nothing else in it.
#   python3 - check | on | off
import os, sys, yaml

PATH = os.path.expanduser("~/shopswiftly-frontend/traefik_conf/dynamic_conf.yml")
START, END = "    # >>> website", "    # <<< website\n"
ROUTERS = START + ''': shopswiftly.in and shop-swiftly.in, from ~/shopswiftly-website
    # The web app's container still asks for the same two addresses through its labels; the priority puts this first.
    website:
      rule: "Host(`shop-swiftly.in`) || Host(`shopswiftly.in`)"
      priority: 1000
      service: website-service
      entryPoints:
        - websecure
      tls:
        certResolver: myresolver

    # Plain http:// used to answer 404.
    website-http:
      rule: "Host(`shopswiftly.in`) || Host(`www.shopswiftly.in`) || Host(`shop-swiftly.in`) || Host(`app.shopswiftly.in`)"
      service: website-service
      middlewares:
        - website-to-https
      entryPoints:
        - web
''' + END
SERVICE = START + '''
    website-service:
      loadBalancer:
        servers:
          - url: "http://shopswiftly-website:80" # container on shopswiftly-frontend_default
''' + END
MIDDLEWARE = START + '''
    website-to-https:
      redirectScheme:
        scheme: https
        permanent: true
''' + END

def without(text):
    while START in text:
        a = text.index(START)
        text = text[:a] + text[text.index(END, a) + len(END):]
    return text.replace("\n  middlewares:\n\n  services:\n", "\n  services:\n")

def with_site(text):
    for anchor in ("\n  routers:\n", "\n  services:\n"):
        assert text.count(anchor) == 1, "can't find a single " + anchor.strip()
    assert "\n  middlewares:" not in text, "there is a middlewares section already: add the redirect by hand"
    text = text.replace("\n  routers:\n", "\n  routers:\n" + ROUTERS)
    return text.replace("\n  services:\n", "\n  middlewares:\n" + MIDDLEWARE + "\n  services:\n" + SERVICE)

mode = sys.argv[1]
old = open(PATH, encoding="utf8").read()
base = without(old)
new = base if mode == "off" else with_site(base)
was, now = yaml.safe_load(old)["http"], yaml.safe_load(new)["http"]
mine = lambda name: name.startswith("website")
for kind in ("routers", "services", "middlewares"):
    a, b = was.get(kind) or {}, now.get(kind) or {}
    others = {k: v for k, v in a.items() if not mine(k)}
    assert others == {k: v for k, v in b.items() if not mine(k)}, "another entry would change: " + kind
    print(f"{kind}: website {sorted(filter(mine, a)) or 'none'} -> {sorted(filter(mine, b)) or 'none'}, {len(others)} others unchanged")
if mode != "check" and new != old:
    keep = os.path.expanduser("~/shopswiftly-website/dynamic_conf.before-" + mode + ".yml")
    open(keep, "w", encoding="utf8").write(old)
    tmp = PATH + ".new"
    open(tmp, "w", encoding="utf8").write(new)
    os.chmod(tmp, os.stat(PATH).st_mode & 0o777)
    os.replace(tmp, PATH)
    print("written; the file as it was is in", keep)
