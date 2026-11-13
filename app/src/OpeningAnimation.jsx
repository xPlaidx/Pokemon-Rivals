import React, { useEffect, useState } from "react";
export default function OpeningAnimation() {
  const [visible, setVisible] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 2100);
    return () => clearTimeout(timer);
  }, []);
  return (
    visible && (
      <div className="opening-animation" aria-hidden="true">
        <img
          src={`${import.meta.env.BASE_URL}emerald/items/poke_ball.png`}
          alt=""
        />
        <strong>RIVALS</strong>
        <span>THE ADVENTURE BEGINS</span>
      </div>
    )
  );
}
