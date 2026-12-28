import React, { useEffect, useRef, useState } from "react";
import { Icon, ShinyMark } from "./art";
import { ItemIcon } from "./item-art";
import "./gift-desk-popup.css";

export default function GiftDeskPopup({ delivery, onClose, loadImage }) {
  const { title, message, gift } = delivery;
  const egg = gift.kind === "shiny-egg";
  const money = gift.kind === "money";
  const [image, setImage] = useState(null);
  const imageLoader = useRef(loadImage);
  useEffect(() => {
    if (!delivery.hasImage) return;
    let active = true;
    imageLoader.current(delivery.id).then(result => {
      if (active && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(result?.data || "")) setImage(result);
    }).catch(() => {}); // A missing image must not block or hide the reward.
    return () => { active = false; };
  }, [delivery.id, delivery.hasImage]);
  const button = useRef(null);
  const dismiss = useRef(onClose);
  dismiss.current = onClose;
  useEffect(() => {
    const prior = document.activeElement;
    button.current?.focus({ preventScroll: true });
    const key = (event) => {
      if (event.key === "Escape") { event.preventDefault(); dismiss.current(); }
      if (event.key === "Tab") { event.preventDefault(); button.current?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (prior?.isConnected) prior.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="reward-backdrop modal-backdrop gift-desk-backdrop" data-popup-standard="off">
      <section className="panel modal gift-desk-popup" role="dialog" aria-modal="true" aria-labelledby="gift-desk-title">
        <span className="gift-desk-eyebrow"><Icon name="gift" size={18} /> GIFT RECEIVED</span>
        <h2 id="gift-desk-title">{title}</h2>
        {!!message && <p className="gift-desk-message">{message}</p>}
        {image && <img src={image.data} alt={image.alt || "Gift artwork"} className="gift-desk-art" onError={() => setImage(null)} />}
        <div className="gift-desk-reward">
          <div className="gift-desk-picture">
            {egg ? <>
              <img src={`${import.meta.env.BASE_URL}emerald/eggs/tall-egg.png`} alt="" />
              <span className="gift-desk-spark"><ShinyMark size={25} /></span>
            </> : money ? <span className="gift-desk-coin" aria-hidden="true">₽</span> : <ItemIcon id={gift.id} size={53} />}
          </div>
          <div className="gift-desk-reward-copy"><strong>{gift.name}</strong><small>{egg ? "It will hatch shiny." : money ? "Added to your wallet." : "Added to your Bag."}</small></div>
          <span className="gift-desk-amount">{money ? "₽" : "×"}{gift.amount.toLocaleString()}</span>
        </div>
        {egg && <p className="gift-desk-hint">Find it in Eggs and move it into an incubator.</p>}
        <button ref={button} type="button" className="btn primary" onClick={onClose}>Got it</button>
      </section>
    </div>
  );
}
