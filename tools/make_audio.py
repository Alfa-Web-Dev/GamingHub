#!/usr/bin/env python3
"""Builds games/_shared/audio/ (real recorded CC0 sounds + music) from a local checkout of
Robj1925/free-sfx-library (sparse). Usage: python3 tools/make_audio.py /path/to/free-sfx-library
Every source is CC0 1.0 / public domain (see docs/SOURCES.md). Output: small mono MP3s (works on every phone)."""
import subprocess, sys, json, re, pathlib
SRC = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/aud/sfx") / "sounds"
OUT = pathlib.Path(__file__).resolve().parent.parent / "games/_shared/audio"
L = "lavender-cc0-sounds/"
WF = L + "warfork-cc0/sounds/"
KI = L + "kenney_interfacesounds/Audio/"
KP = L + "kenney_impactsounds/Audio/"
KR = L + "kenney_rpgaudio/Audio/"
CR = L + "80-CC0-creature-SFX/"
SW = L + "bb - Slide Whistle (Aug 2021)/"
SK = "sfx-kit/"
SKT = "soundkit/sfx/"
# name -> (list of source files, max seconds, gain dB)   (several files = random variants: name1, name2 ...)
SFX = {
 "click": ([KI + "click_001.ogg", KI + "click_003.ogg"], 1, 0),
 "ok": ([WF + "menu/ok.wav"], 1, 0), "back": ([KI + "back_001.ogg"], 1, 0), "select": ([KI + "select_001.ogg"], 1, 0),
 "error": ([KI + "error_004.ogg"], 1.2, 0),
 "coin": ([KR + "handleCoins.ogg", KR + "handleCoins2.ogg", SK + "money/money-coin-drop.wav"], 1.4, 0),
 "pickup": ([WF + "items/ammo_pickup.ogg", WF + "items/shell_pickup.ogg", WF + "items/health_5.ogg"], 1.4, 0),
 "powerup": ([WF + "items/quad_pickup.ogg", WF + "items/megahealth.ogg"], 2, 0),
 "thud": ([KP + "impactSoft_heavy_000.ogg", KP + "impactSoft_heavy_002.ogg", KP + "impactSoft_medium_001.ogg"], 1.2, 0),
 "punch": ([KP + "impactPunch_heavy_001.ogg", KP + "impactPunch_medium_002.ogg"], 1.2, 0),
 "wood": ([KP + "impactWood_heavy_001.ogg", KP + "impactWood_medium_002.ogg", KP + "impactWood_light_003.ogg"], 1.2, 0),
 "metal": ([KP + "impactMetal_heavy_001.ogg", KP + "impactMetal_medium_002.ogg", KP + "impactPlate_heavy_001.ogg"], 1.5, 0),
 "bump": ([KP + "impactGeneric_light_001.ogg", KP + "impactGeneric_light_003.ogg"], 1, 0),
 "glass": ([KP + "impactGlass_medium_001.ogg", KP + "impactGlass_light_002.ogg"], 1.5, 0),
 "boom": ([SK + "booms-and-bass/boom-hit-medium.wav", SK + "booms-and-bass/boom-hit-soft.wav"], 2, 0),
 "boing": ([SK + "bounce-spin-zoom/move-spring.wav", SK + "bounce-spin-zoom/move-bounce.wav", SW + "Bounce Up and Down.wav"], 1.4, 0),
 "slide_up": ([SW + "Quick Rise.wav", SW + "Fast Rise.wav"], 1.2, 0), "slide_down": ([SW + "Fast Drop.wav", SW + "Wobble Drop.wav"], 1.5, 0),
 "wobble": ([SW + "Drunk 1.wav", SW + "Wobble Fall.wav"], 2, 0),
 "whoosh": ([SK + "whooshes/whoosh-fast-soft.wav", SK + "whooshes/whoosh-medium-soft.wav", SK + "whooshes/whoosh-fast-medium.wav"], 1.4, 0),
 "swish": ([SK + "swishes-and-zips/" + n for n in ("swish-fast-soft.wav",)] if False else [SK + "whooshes/whoosh-slow-soft.wav"], 1.6, 0),
 "pop": ([SK + "pops/pop-small-out.wav", SK + "pops/pop-medium-bubble.wav", SKT + "cartoon-pop.wav"], 0.8, 0),
 "balloon": ([SKT + "cartoon-balloon-pop.wav"], 1, 0),
 "squeak": ([SKT + "popping-squeak.wav", SW + "Quick Low Squeak.wav"], 1, 0),
 "meow": ([L + "Micro Pack - Cat Meows/Cat Meows - Food Time %d.wav" % i for i in (1, 4, 7, 12)] + [L + "Micro Pack - Cat Meows/Cat Meows - Tiny Tito.wav"], 1.8, 0),
 "bark": ([CR + "barking_01.ogg", CR + "barking_02.ogg"], 1.5, 0),
 "critter": ([CR + "cute_%02d.ogg" % i for i in (1, 3, 5, 8)], 1.2, 0),
 "burp": ([CR + "burp_01.ogg", CR + "burp_02.ogg"], 1.5, 0),
 "grunt": ([CR + "grunt_01.ogg", CR + "grunt_03.ogg"], 1.2, 0),
 "moo": ([L + "beast_or_animal/Voice 1.wav", L + "beast_or_animal/Voice 2.wav"], 2.2, 0),
 "alien": ([CR + "alien_01.ogg", CR + "alien_03.ogg", CR + "alien_05.ogg"], 1.6, 0),
 "win": ([SKT + "level-up-success-fanfare.wav", SKT + "victory-fanfare-sting.wav"], 4, 0),
 "yay": ([SKT + "uplifting-success-stinger.wav", SKT + "success-fanfare.wav"], 3, 0),
 "fail": ([SKT + "fail-party-horn-wah-wah.wav", SKT + "horn-fail-wah-wah-low.wav"], 3, 0),
 "cheer": ([SK + "celebration/celebration-applause-small.wav", SK + "celebration/celebration-popper.wav"], 3, 0),
 "explosion": ([L + "100-CC0-SFX/explosion.ogg", L + "50-cc0-sci-fi-sfx/explosion_01.ogg", WF + "weapons/rocket_strong_explosion.ogg", WF + "weapons/gren_strong_explosion1.ogg"], 3.5, 0),
 "bang": ([L + "25-CC0-bang-sfx/bang_0%d.ogg" % i for i in (1, 3, 5)], 1.5, 0),
 "pistol": ([L + "100-CC0-SFX/shot_01.ogg", L + "100-CC0-SFX/shot_02.ogg"], 1.2, 0),
 "rifle": ([WF + "weapons/machinegun_fire.ogg"], 0.6, 0), "shotgun": ([WF + "weapons/riotgun_fire_strong.ogg"], 1.4, 0),
 "rocket": ([WF + "weapons/rocket_fire_strong.ogg"], 2, 0), "laser": ([WF + "weapons/laser_strong_fire.ogg", L + "50-cc0-sci-fi-sfx/retro_laser_01.ogg"], 1.2, 0),
 "plasma": ([WF + "weapons/plasmagun_strong1.ogg", WF + "weapons/plasmagun_strong2.ogg"], 1.2, 0),
 "reload": ([WF + "weapons/weapon_switch.ogg"], 1, 0), "empty": ([WF + "weapons/weapon_noammo.ogg"], 1, 0),
 "ricochet": ([WF + "weapons/ric1.ogg", WF + "weapons/ric2.ogg"], 1.2, 0),
 "hitmark": ([WF + "misc/hit_1.wav", WF + "misc/hit_2.wav"], 0.7, 0), "kill": ([WF + "misc/kill.wav"], 1.5, 0),
 "step_grass": ([KP + "footstep_grass_00%d.ogg" % i for i in range(5)], 0.6, 0), "step_concrete": ([KP + "footstep_concrete_00%d.ogg" % i for i in range(5)], 0.6, 0),
 "step_wood": ([KP + "footstep_wood_00%d.ogg" % i for i in range(5)], 0.6, 0), "step_snow": ([KP + "footstep_snow_00%d.ogg" % i for i in range(5)], 0.6, 0),
 "jump": ([WF + "players/male/jump_1.ogg", WF + "players/male/jump_2.ogg"], 1, 0), "land": ([WF + "players/male/fall_1.ogg", WF + "players/male/fall_2.ogg"], 1, 0),
 "hurt": ([WF + "players/male/pain25.ogg", WF + "players/male/pain50.ogg", WF + "players/male/pain75.ogg", WF + "players/male/pain100.ogg"], 1.4, 0),
 "die": ([WF + "players/male/death.ogg", WF + "players/male/falldeath.ogg"], 2, 0), "gasp": ([WF + "players/male/gasp.ogg"], 1, 0),
 "splash": ([WF + "world/water_in.ogg"], 1.5, 0), "teleport": ([L + "50-cc0-sci-fi-sfx/teleport_01.ogg", WF + "world/tele_in.ogg"], 1.5, 0),
 "jumppad": ([WF + "world/jumppad.ogg"], 1.2, 0),
 "beam": ([WF + "weapons/laser_strong_hum.ogg"], 3.0, -3),   # loop: tractor beam / hum
 "engine": ([L + "MMRetroArcadeSoundsPack1_0_5/Vehicles/wav/Engine1Loop.wav"], 4, -2),
 "rev": ([L + "MMRetroArcadeSoundsPack1_0_5/Vehicles/wav/Rev2.wav", L + "MMRetroArcadeSoundsPack1_0_5/Vehicles/wav/Rev4.wav"], 2.5, 0),
 "skid": ([L + "MMRetroArcadeSoundsPack1_0_5/Vehicles/wav/Skid3.wav", L + "MMRetroArcadeSoundsPack1_0_5/Vehicles/wav/Skid6.wav"], 2, 0),
 "countdown": ([WF + "misc/timer_bip_bip.wav"], 1, 0), "tick": ([WF + "misc/timer_ploink.wav"], .5, 0),
}
# music: name -> (source, seconds max (trim, with fade), gain)
MUSIC = {
 "happy": SKT.replace("sfx/", "music-beds/") + "happy-adventure.mp3", "casual": SKT.replace("sfx/", "music-beds/") + "casual-afternoon.mp3",
 "field": SKT.replace("sfx/", "music-beds/") + "field-of-dreams.mp3", "prairie": SKT.replace("sfx/", "music-beds/") + "prairie-nights.mp3",
 "summer": SKT.replace("sfx/", "music-beds/") + "summer-memories.mp3", "peaceful": SKT.replace("sfx/", "music-beds/") + "peaceful-days.mp3",
 "techno": SKT.replace("sfx/", "music-beds/") + "techno-drive.mp3", "beat": SKT.replace("sfx/", "music-beds/") + "power-of-the-beat.mp3",
 "cyber": SKT.replace("sfx/", "music-beds/") + "cyberpunk-moonlight-sonata.mp3", "star": SKT.replace("sfx/", "music-beds/") + "observing-the-star.mp3",
 "orch": SKT.replace("sfx/", "music-beds/") + "orchestral-ending.mp3", "insist": SKT.replace("sfx/", "music-beds/") + "insistent.mp3",
 "magic": SKT.replace("sfx/", "music-beds/") + "magic-town.mp3", "flower": SKT.replace("sfx/", "music-beds/") + "flowerbed-fields.mp3",
 "hop": (L + "warfork-cc0/music/") + "fvi-HippetyHop.ogg", "fireworks": (L + "warfork-cc0/music/") + "fvi-Fireworks.ogg",
 "chronos": (L + "warfork-cc0/music/") + "fvi-Chronos.ogg", "beatone": (L + "warfork-cc0/music/") + "fvi-BeatOne.ogg",
 "arpent": (L + "warfork-cc0/music/") + "fvi-Arpent.ogg", "night": (L + "warfork-cc0/music/") + "fvi-3amWestEnd.ogg",
}

def run(args):
    return subprocess.run(args, capture_output=True, text=True)

def peak(src):
    r = run(["ffmpeg", "-hide_banner", "-i", str(src), "-af", "volumedetect", "-f", "null", "-"])
    m = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr)
    return float(m.group(1)) if m else 0.0

def conv(src, dst, secs, gain, music=False):
    g = -2.0 - peak(src) + gain if not music else 0
    if music:
        af = f"loudnorm=I=-20:TP=-2:LRA=11"
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src), "-t", str(secs), "-af", af + f",afade=t=out:st={secs-2}:d=2", "-ac", "2", "-ar", "44100", "-b:a", "64k", str(dst)]
    else:
        af = f"silenceremove=start_periods=1:start_threshold=-50dB,volume={g:.1f}dB,afade=t=out:st={max(0.05,secs-0.08)}:d=0.08"
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(src), "-t", str(secs), "-af", af, "-ac", "1", "-ar", "44100", "-b:a", "56k", str(dst)]
    r = run(cmd)
    return r.returncode == 0

def main():
    OUT.mkdir(parents=True, exist_ok=True); (OUT / "music").mkdir(exist_ok=True)
    man = {"sfx": {}, "music": {}}
    for name, (files, secs, gain) in SFX.items():
        n = 0
        for f in files:
            p = SRC / f
            if not p.exists(): print("MISSING", f); continue
            n += 1; dst = OUT / f"{name}{n}.mp3"
            if not conv(p, dst, secs, gain): print("FAIL", f); n -= 1
        if n: man["sfx"][name] = n
    for name, f in MUSIC.items():
        p = SRC / f
        if not p.exists(): print("MISSING", f); continue
        dst = OUT / "music" / f"{name}.mp3"
        if conv(p, dst, 100, 0, True): man["music"][name] = 1
    json.dump(man, open(OUT / "manifest.json", "w"), separators=(",", ":"))
    tot = sum(f.stat().st_size for f in OUT.rglob("*.mp3"))
    print(len(man["sfx"]), "sfx groups,", len(man["music"]), "tracks,", tot // 1024, "KB")

if __name__ == "__main__":
    main()
