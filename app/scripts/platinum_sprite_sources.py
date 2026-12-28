"""Source selection shared by the Platinum stills and entry poses."""

# The species-root pictures of these forms use placeholder palettes. The
# cartridge uses the indexed art and both palettes in forms/base instead.
PLATINUM_BASE_FORMS = ("burmy", "wormadam", "shellos", "gastrodon")


def base_picture(folder, face):
    places = [folder]
    forms = folder / "forms"
    if folder.name in PLATINUM_BASE_FORMS:
        places = [forms / "base"]
    elif forms.is_dir():
        places += sorted(forms.iterdir(), key=lambda f: (f.name not in ("base", "a", "normal", "plant", "west"), f.name))
    for place in places:
        for gender in ("male_", "female_", ""):
            picture = place / f"{gender}{face}.png"
            if picture.is_file():
                return picture
    raise FileNotFoundError(f"{folder}: no {face} sprite")


def sprite_palette(picture, folder, kind):
    # Never silently fall back to the identical root palettes for these forms.
    directories = (picture.parent,) if folder.name in PLATINUM_BASE_FORMS else (picture.parent, folder)
    for directory in directories:
        palette = directory / f"{kind}.pal"
        if palette.is_file():
            return palette
    raise FileNotFoundError(f"{picture}: no {kind} palette")
