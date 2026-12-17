#!/usr/bin/env python3
"""Strip unused animations from a .glb and rebuild a compact binary chunk.
usage: glb_compact.py in.glb out.glb Anim1,Anim2,..."""
import json, struct, sys
CS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}
def compact(src, dst, keep):
    b = open(src, "rb").read(); jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + jl])
    bl = struct.unpack("<I", b[20 + jl:24 + jl])[0]; bin_ = b[28 + jl:28 + jl + bl]
    j["animations"] = [a for a in j.get("animations", []) if a["name"] in keep]
    used = []
    def u(i):
        if i not in used: used.append(i)
    for m in j["meshes"]:
        for p in m["primitives"]:
            for a in p["attributes"].values(): u(a)
            if "indices" in p: u(p["indices"])
            for t in p.get("targets", []):
                for a in t.values(): u(a)
    for s in j.get("skins", []):
        if "inverseBindMatrices" in s: u(s["inverseBindMatrices"])
    for an in j["animations"]:
        for s in an["samplers"]: u(s["input"]); u(s["output"])
    out = bytearray(); bvs = []; accs = []; mp = {}
    def add(data):
        while len(out) % 4: out.append(0)
        off = len(out); out.extend(data); bvs.append({"buffer": 0, "byteOffset": off, "byteLength": len(data)}); return len(bvs) - 1
    for i in used:
        a = dict(j["accessors"][i]); bv = j["bufferViews"][a["bufferView"]]; es = CS[a["componentType"]] * TC[a["type"]]
        assert "sparse" not in a
        stride = bv.get("byteStride", es); base = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        if stride == es: data = bin_[base:base + a["count"] * es]
        else: data = b"".join(bin_[base + k * stride: base + k * stride + es] for k in range(a["count"]))
        a["bufferView"] = add(data); a.pop("byteOffset", None); mp[i] = len(accs); accs.append(a)
    imgs = j.get("images", [])
    for im in imgs:
        if "bufferView" in im:
            bv = j["bufferViews"][im["bufferView"]]; o = bv.get("byteOffset", 0); im["bufferView"] = add(bin_[o:o + bv["byteLength"]])
    for m in j["meshes"]:
        for p in m["primitives"]:
            p["attributes"] = {k: mp[v] for k, v in p["attributes"].items()}
            if "indices" in p: p["indices"] = mp[p["indices"]]
            if "targets" in p: p["targets"] = [{k: mp[v] for k, v in t.items()} for t in p["targets"]]
    for s in j.get("skins", []):
        if "inverseBindMatrices" in s: s["inverseBindMatrices"] = mp[s["inverseBindMatrices"]]
    for an in j["animations"]:
        for s in an["samplers"]: s["input"] = mp[s["input"]]; s["output"] = mp[s["output"]]
    j["accessors"] = accs; j["bufferViews"] = bvs; j["buffers"] = [{"byteLength": len(out)}]
    if not j["animations"]: j.pop("animations")
    js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    while len(out) % 4: out.append(0)
    blob = struct.pack("<II", len(out), 0x004E4942) + bytes(out)
    jc = struct.pack("<II", len(js), 0x4E4F534A) + js
    open(dst, "wb").write(struct.pack("<III", 0x46546C67, 2, 12 + len(jc) + len(blob)) + jc + blob)
if __name__ == "__main__": compact(sys.argv[1], sys.argv[2], set(sys.argv[3].split(",")))
