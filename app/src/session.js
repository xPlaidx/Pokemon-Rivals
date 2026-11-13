// The online sign-in: the login token stays on the phone between launches, so a player signs in once
// (until the server ends the session, or they log out), not on every launch. The token is only valid
// for the server it came from, and is never part of a backup.
import { getServerUrl } from "./server-connection.js";

export const SESSION_KEYS = ["rivals.token", "rivals.token.server"];
const TOKEN = "rivals.token",
  SERVER = "rivals.token.server",
  TRAINER = "rivals.lastTrainer";
export function getToken() {
  try {
    const token = localStorage.getItem(TOKEN);
    if (!token) return "";
    if (localStorage.getItem(SERVER) !== getServerUrl()) {
      clearToken(); // the server address changed: that token belongs to another server
      return "";
    }
    return token;
  } catch {
    return "";
  }
}
export function saveToken(token) {
  try {
    localStorage.setItem(TOKEN, token);
    localStorage.setItem(SERVER, getServerUrl());
  } catch {}
}
export function clearToken() {
  try {
    SESSION_KEYS.forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("rivals.token"); // an older build kept it here
  } catch {}
}
// The trainer name is remembered (never the password) so signing in again is quicker.
export const lastTrainer = () => {
  try {
    return localStorage.getItem(TRAINER) || "";
  } catch {
    return "";
  }
};
export const rememberTrainer = (name) => {
  try {
    localStorage.setItem(TRAINER, name);
  } catch {}
};
