import React from "react";
import { FitSprite, TrainerPic, TrainerPortrait } from "./art";
import { ItemIcon } from "./item-art";
import { questArt } from "./quest-ready";

// The picture on a quest, chain or goal card, chosen to suit it (see QUEST_ART).
export default function QuestArt({ id, size = 66, pad = 9, seed = "" }) {
  const a = questArt(id, seed),
    inner = size - 2 * pad;
  if (a.trainer) return <TrainerPic pic={a.trainer} size={Math.round(inner * 1.05)} className="quest-trainer" />;
  if (a.image)
    return <img className="chain-art" src={`${import.meta.env.BASE_URL}emerald/${a.image}`} alt="" width={inner} height={inner} />;
  if (a.item) return <ItemIcon id={a.item} size={Math.round(inner * 0.9)} />;
  if (a.avatar)
    return (
      <span className="quest-avatar" style={{ width: inner, height: inner }}>
        <TrainerPortrait />
      </span>
    );
  return <FitSprite species={a.species} form={a.form} gender={a.gender} shiny={a.shiny} size={size} pad={pad} />;
}
