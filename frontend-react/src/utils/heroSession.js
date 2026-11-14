let heroShownInThisLoad = false;

export function markHeroShown() {
  heroShownInThisLoad = true;
}

export function hasHeroBeenShown() {
  return heroShownInThisLoad;
}
