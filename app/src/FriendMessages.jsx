import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMessageScreenSwipe } from "./message-screen-swipe";
import { useMessageNativeEditor } from "./message-native-editor";
import { fitMessageViewport, messageEditor, messageKeyboardSettled, sampleMessageKeyboardMotion, retargetMessageKeyboardMotion } from "./message-screen-viewport";
import { Icon } from "./art";
import { FriendAvatar } from "./Friends";
import "./friend-messaging.css";

// Fixed quick replies: one tap sends the phrase as a normal message.
const QUICK_REPLIES = ["GG!", "Rematch?", "On my way", "Thanks!", "Give me a minute"];
const REACTIONS = ["❤️", "👍", "😂", "😮", "😢"];
export default function FriendMessages({
  api,
  me,
  friends,
  initialFriend = "",
  directOnly = false,
  scopedGroup = null,
  onClose,
  onRead,
  onConversation,
  onChallenge,
  onTrade,
}) {
  const [friend, setFriend] = useState(initialFriend);
  const [inbox, setInbox] = useState([]), [search, setSearch] = useState("");
  const [inboxReady, setInboxReady] = useState(false);
  const inboxCapability = useRef(null);
  const inboxBusy = useRef(false);
  const [groups, setGroups] = useState(()=>scopedGroup?[scopedGroup]:[]),
    [groupsReady, setGroupsReady] = useState(null),
    [creating, setCreating] = useState(false),
    [groupName, setGroupName] = useState(""),
    [members, setMembers] = useState([]),
    [leaving, setLeaving] = useState(false);
  const groupId = friend.startsWith("group:") ? friend.slice(6) : null;
  const group = groups.find((g) => g.id === groupId);
  const createRetry = useRef(null);
  const creatingNow = useRef(creating);
  creatingNow.current = creating;
  const [rows, setRows] = useState([]),
    [older, setOlder] = useState(false),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [typing, setTyping] = useState(false),
    [mutes, setMutes] = useState([]),
    [selected, setSelected] = useState(null);
  const [toolsOpen, setToolsOpen] = useState(false),
    [repliesOpen, setRepliesOpen] = useState(false),
    [away, setAway] = useState(false),
    [loading, setLoading] = useState(!!friend),
    [loadError, setLoadError] = useState("");
  const drafts = useRef(new Map());
  const sendInFlight = useRef(false);
  const groupReactionPending = useRef(new Set());
  const messageHold = useRef(null);
  const cancelMessageHold = () => { clearTimeout(messageHold.current?.timer); messageHold.current = null; };
  useEffect(() => cancelMessageHold, [friend]);
  const preserveScroll = useRef(null);
  const composer = useRef(null), focusInboxSearch = useRef(false);
  const friendNow = useRef(friend); friendNow.current=friend;
  const inboxScroll = useRef(0);
  const sheet = useRef(null), surface = useRef(null);
  const closing = useRef(false), closeTimer = useRef(0);
  const restingViewport = useRef({width:0,height:0,scrollX:0,scrollY:0});
  const closeNow = useRef(onClose);
  closeNow.current = onClose;
  const actionError = error || loadError;
  const updateDraft = (value) => {
    drafts.current.set(friend, value);
    setDraft(value);
  };
  const typedAt = useRef(0);
  const generation = useRef(0),
    read = useRef(0),
    retry = useRef(new Map()),
    list = useRef(null),
    bottom = useRef(true);
  const apiNow = useRef(api);
  apiNow.current = api;
  const refreshInbox = async () => {
    if (directOnly || document.hidden || inboxBusy.current) return;
    inboxBusy.current = true;
    try {
      let result;
      if (inboxCapability.current !== false) {
        try { result = await apiNow.current("messages/inbox"); }
        catch (e) { if (inboxCapability.current === true) throw e; inboxCapability.current = false; }
        if (result && Array.isArray(result.direct) && Array.isArray(result.groups)) inboxCapability.current = true;
        else if (result) { inboxCapability.current = false; result = null; }
      }
      // Old servers keep the entire existing messaging workflow usable.
      if (!result) {
        const [groupData, alerts] = await Promise.all([apiNow.current("groups"), apiNow.current("alerts")]);
        result = { groups: groupData.groups || [], direct: friends.map(f => ({
          name:f.name, unread:(alerts.messages || []).find(m=>m.friend===f.name)?.count || 0
        })) };
      }
      setInbox(result.direct || []);
      setGroups(result.groups || []);
      if (Array.isArray(result.mutes)) setMutes(result.mutes);
      setGroupsReady(true);
      setInboxReady(true);
    } catch { setGroupsReady(false); }
    finally { inboxBusy.current = false; }
  };
  useEffect(() => {
    if (directOnly) return;
    refreshInbox();
    const timer = setInterval(refreshInbox, friend ? 12000 : 5000);
    document.addEventListener("visibilitychange", refreshInbox);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refreshInbox); };
  }, [directOnly, friend, friends.length]);
  useEffect(() => {
    apiNow.current("messages/mutes").then((r) => setMutes(r.mutes || [])).catch(() => {});
  }, []);
  const muted = mutes.includes(friend);
  const toggleMute = async () => {
    try {
      const r = await apiNow.current("messages/mute", { chat: friend, on: !muted });
      setMutes(r.mutes || []);
      onRead?.();
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    onConversation?.(creating ? null : friend);
  }, [friend, creating]);
  useEffect(() => {
    const key = ++generation.current;
    read.current = 0;
    setRows([]);
    setOlder(false);
    setDraft(drafts.current.get(friend) || "");
    bottom.current = true;
    preserveScroll.current = null;
    typedAt.current = 0;
    setAway(false);
    setRepliesOpen(false);
    setToolsOpen(false);
    setLoading(!!friend);
    setLoadError("");
    setError("");
    setTyping(false);
    setSelected(null);
    let inflight = false, bootstrapping = true;
    const poll = async () => {
      if (!friend || creatingNow.current || document.hidden || inflight) return;
      inflight = true;
      try {
        const result = await apiNow.current(
          groupId
            ? `groups/messages?group=${encodeURIComponent(groupId)}`
            : `messages?with=${encodeURIComponent(friend)}`,
        );
        if (generation.current !== key) return;
        setLoadError("");
        setTyping(!!result.typing);
        setRows((old) =>
          [
            ...new Map(
              [...old, ...result.messages].map((r) => [r.id, r]),
            ).values(),
          ].sort((a, b) => a.id - b.id),
        );
        if (bootstrapping) {
          bootstrapping = false;
          setOlder(result.hasOlder);
          setLoading(false);
        }
        const through = result.messages.at(-1)?.id || 0;
        if (bottom.current && through > read.current) {
          const lastRead = read.current;
          read.current = through;
          try {
            await apiNow.current(
              groupId ? "groups/read" : "messages/read",
              groupId ? { group: groupId, through } : { name: friend, through },
            );
          } catch {
            if (generation.current === key) read.current = lastRead;
            return;
          }
          if (generation.current !== key) return;
          if (groupId) setGroups((old) => old.map((g) => (g.id === groupId ? { ...g, unread: 0 } : g)));
          else setInbox(old=>old.map(row=>row.name===friend?{...row,unread:0}:row));
          onRead?.();
        }
      } catch (e) {
        if (generation.current === key) {
          setLoading(false);
          setLoadError(e.message);
        }
      } finally {
        inflight = false;
      }
    };
    poll();
    // An open conversation checks every 2 seconds so replies, reactions and typing feel live.
    const timer = setInterval(poll, 2000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      generation.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [friend]);
  const jump = () => {
    bottom.current = true;
    setAway(false);
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  };
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (preserveScroll.current) {
      const { height, top } = preserveScroll.current;
      preserveScroll.current = null;
      el.scrollTop = top + el.scrollHeight - height;
    } else if (bottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [rows, creating]);
  useEffect(() => {
    const el = list.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => {
      if (bottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [friend, creating]);
  const nativeEditor = useMessageNativeEditor(sheet, {message:{value:draft,change:value=>onDraft(value),send:value=>send(null,undefined,undefined,value),maxLength:1000}, search:{value:search,change:setSearch,maxLength:250}, group:{value:groupName,change:setGroupName,maxLength:80}});
  const blurEditor = () => {
    const native = nativeEditor.dismiss();
    const editor = messageEditor(sheet.current);
    editor?.blur();
    return !!editor || native;
  };
  // Keep the opaque cover alive through the native keyboard's dismissal.
  // A quick tap with no software keyboard closes immediately.
  const afterKeyboard = (action) => {
    if (closing.current) return;
    const focused = blurEditor();
    const root = document.documentElement, vv = window.visualViewport;
    const settled = () => messageKeyboardSettled({
      nativeState:root.dataset.rivalsNativeKeyboard,
      nativeEditor:nativeEditor.pending() || root.dataset.rivalsMessageEditor === "active",
      domEditor:!!messageEditor(sheet.current), layoutHeight:Math.max(window.innerHeight,root.clientHeight),
      restingHeight:restingViewport.current.height, visualHeight:vv?.height, visualTop:vv?.offsetTop,
    });
    const restorePosition = () => {
      const resting=restingViewport.current;
      if(window.scrollY!==resting.scrollY||window.scrollX!==resting.scrollX)
        window.scrollTo({top:resting.scrollY,left:resting.scrollX,behavior:"instant"});
    };
    if (!focused && settled()) { restorePosition();action();return; }
    closing.current = true;
    if (sheet.current) sheet.current.dataset.chatClosing = "";
    const started = performance.now();
    let clearAt = 0;
    const finishWhenClear = () => {
      if(!sheet.current?.isConnected)return;
      const now=performance.now();
      if(settled()){
        // Restore the pre-Messages document position while still completely
        // covered, then require two stable frames (not a stale native down).
        restorePosition();
        if(!clearAt)clearAt=now;
        if(now-clearAt>=48){
          closing.current=false;delete sheet.current.dataset.chatClosing;action();return;
        }
      }else clearAt=0;
      // A stalled native keyboard must not reveal a broken underlying screen.
      // Unlock the current page instead, so the user can retry Back/Close.
      if(now-started>1800){closing.current=false;delete sheet.current.dataset.chatClosing;return;}
      closeTimer.current=window.setTimeout(finishWhenClear,24);
    };
    finishWhenClear();
  };
  const closeScreen = () => afterKeyboard(() => closeNow.current());
  const goBack = (navigation) => {
    if (closing.current) return;
    if (creating) { afterKeyboard(()=>{setCreating(false);setError("");});return; }
    if (friend && !directOnly) {
      const returnToInbox=()=>{setLeaving(false);setFriend("");};
      const root=document.documentElement;
      const keyboardUp=sheet.current?.dataset.chatKeyboard==="true"||root.dataset.rivalsNativeKeyboard==="up"||nativeEditor.pending();
      if(navigation?.source==="swipe"&&keyboardUp){
        // A completed edge gesture returns directly to the live inbox. Keep
        // the active native responder (or focus the real browser search
        // field during this same gesture) instead of hiding and reopening the
        // software keyboard. The chat draft belongs to this friend only.
        const origin=friend,previous=drafts.current.get(origin);
        if(nativeEditor.transferMessageToSearch(value=>{
          const current=drafts.current.get(origin);
          if(current!==previous&&current!==undefined)return;
          drafts.current.set(origin,value);
          if(friendNow.current===origin)setDraft(value);
        })) {returnToInbox();return;}
        if(!nativeEditor.supported){focusInboxSearch.current=true;returnToInbox();return;}
      }
      afterKeyboard(returnToInbox);return;
    }
    closeScreen();
  };
  const screenKey = creating ? "compose" : friend || "inbox";
  const suppressSwipeClick = useMessageScreenSwipe(surface, sheet, screenKey, goBack);
  // Native edges are reported under the currently active editor session.
  // A delayed callback from the conversation cannot also close the inbox
  // or a newly opened Messages screen.
  useLayoutEffect(() => {
    const nativeBack = e => {
      if (e.detail?.type === "edge-back" && nativeEditor.owns(e.detail.id)) goBack({source:"swipe"});
    };
    window.addEventListener("rivals:message-editor", nativeBack);
    return () => window.removeEventListener("rivals:message-editor", nativeBack);
  });
  useEffect(() => {
    const close = (e) => e.key === "Escape" && goBack();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, friend, creating, directOnly]);
  const send = async (e, quick, kind, nativeDraft) => {
    e?.preventDefault?.();
    // UIKit supplies the exact current draft, including any text just committed
    // before tapping Send. Preserve edits typed while the request is pending.
    const sentDraft = nativeDraft ?? draft;
    const text = (quick ?? sentDraft).trim();
    if (busy || sendInFlight.current || !text || !friend || [...text].length > 500) return;
    sendInFlight.current = true;
    const key = generation.current;
    let attempt = retry.current.get(friend);
    if (!attempt || attempt.text !== text || attempt.kind !== kind) {
      attempt = { text, kind, id: crypto.randomUUID() };
      retry.current.set(friend, attempt);
    }
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current(
        groupId ? "groups/send" : "messages/send",
        {
          ...(groupId ? { group: groupId } : { name: friend }),
          text,
          ...(kind && { kind }),
          clientId: attempt.id,
        },
      );
      if (generation.current !== key) return;
      bottom.current = true;
      setAway(false);
      setRepliesOpen(false);
      setRows((old) =>
        [
          ...new Map([...old, result.message].map((r) => [r.id, r])).values(),
        ].sort((a, b) => a.id - b.id),
      );
      if (quick === undefined && drafts.current.get(friend) === sentDraft) {
        drafts.current.delete(friend);
        setDraft("");
      }
      retry.current.delete(friend);
      if (groupId) setGroups(old => old.map(g => g.id === groupId ? { ...g, last: result.message, updatedAt: result.message.sentAt } : g));
      else setInbox(old => [...old.filter(row=>row.name!==friend),{ name:friend, unread:0, last:result.message }]);
    } catch (e) {
      if (generation.current === key) setError(e.message);
    } finally {
      sendInFlight.current = false;
      setBusy(false);
    }
  };
  const remove = async (id) => {
    setSelected(null);
    try {
      await apiNow.current("messages/delete", { name: friend, id });
      setRows((old) => old.map((r) => (r.id === id ? { ...r, text: "", deleted: true, reactions: undefined } : r)));
    } catch (e) {
      setError(e.message);
    }
  };
  const react = async (id, emoji) => {
    setSelected(null);
    if (groupId) {
      const key = generation.current, pendingKey = `${key}:${id}`;
      if (groupReactionPending.current.has(pendingKey)) return;
      groupReactionPending.current.add(pendingKey);
      try {
        const result = await apiNow.current("groups/react", { group: groupId, id, emoji });
        if (generation.current === key)
          setRows(old => old.map(row => row.id === id ? { ...row, reactions: result.reactions } : row));
      } catch (e) {
        if (generation.current === key) setError(e.message);
      } finally {
        groupReactionPending.current.delete(pendingKey);
      }
      return;
    }
    try {
      await apiNow.current("messages/react", { name: friend, id, emoji });
      setRows((old) =>
        old.map((r) => {
          if (r.id !== id) return r;
          const others = (r.reactions || []).filter((x) => x.user !== me);
          const had = (r.reactions || []).find((x) => x.user === me)?.emoji === emoji;
          return { ...r, reactions: had ? others : [...others, { user: me, emoji }] };
        }),
      );
    } catch (e) {
      setError(e.message);
    }
  };
  const onDraft = (value) => {
    updateDraft(value);
    if (!groupId && friend && value && Date.now() - typedAt.current > 3000) {
      typedAt.current = Date.now();
      apiNow.current("messages/typing", { name: friend }).catch(() => {});
    }
  };
  const loadOlder = async () => {
    if (busy || !rows.length) return;
    setBusy(true);
    const key = generation.current,
      el = list.current;
    try {
      const result = await apiNow.current(
        groupId
          ? `groups/messages?group=${encodeURIComponent(groupId)}&before=${rows[0].id}`
          : `messages?with=${encodeURIComponent(friend)}&before=${rows[0].id}`,
      );
      if (generation.current !== key) return;
      bottom.current = false;
      preserveScroll.current = { height: el.scrollHeight, top: el.scrollTop };
      setRows((old) => [...new Map([...result.messages, ...old].map((r) => [r.id, r])).values()].sort((a, b) => a.id - b.id));
      setOlder(result.hasOlder);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const createGroup = async (e) => {
    e.preventDefault();
    if (busy || !groupName.trim() || !members.length) return;
    const payload = { name: groupName.trim(), members: [...members].sort() };
    const signature = JSON.stringify(payload);
    if (createRetry.current?.signature !== signature)
      createRetry.current = { signature, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const result = await apiNow.current("groups/create", {
        ...payload,
        clientId: createRetry.current.id,
      });
      setGroups((old) => [
        ...old.filter((g) => g.id !== result.group.id),
        result.group,
      ]);
      blurEditor();
      setFriend(`group:${result.group.id}`);
      setCreating(false);
      setGroupName("");
      setMembers([]);
      createRetry.current = null;
      onRead?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const leaveGroup = async () => {
    if (!groupId || busy) return;
    setBusy(true);
    setError("");
    try {
      await apiNow.current("groups/leave", { group: groupId });
      setGroups((old) => old.filter((g) => g.id !== groupId));
      blurEditor();
      setFriend("");
      setLeaving(false);
      onRead?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  // WKWebView can pan the visual viewport when it focuses a field without resizing the layout viewport.
  // Keep this portal in the visible bounds, independent of the generic popup machinery.
  useLayoutEffect(() => {
    const el = sheet.current;
    const vv = window.visualViewport;
    let frame = 0;
    let retries = [];
    let lastWidth = 0, baselineHeight = 0, previouslyOpen = false, lastBounds=null;
    let nativeMotion=null;
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    const fit = () => {
      frame = 0;
      if (!el?.isConnected) return;
      const root = document.documentElement;
      const layoutHeight = Math.max(window.innerHeight, root.clientHeight);
      if(restingViewport.current.width!==root.clientWidth){restingViewport.current={width:root.clientWidth,height:layoutHeight,scrollX:window.scrollX,scrollY:window.scrollY};}
      const width = root.clientWidth;
      const nativeState = root.dataset.rivalsNativeKeyboard, editing = !!messageEditor(el);
      if (lastWidth !== width) { lastWidth = width; baselineHeight = layoutHeight; previouslyOpen = false; nativeMotion=null; }
      else if (!editing && nativeState !== "up" && Math.abs((vv?.height || layoutHeight)-layoutHeight) < 40)
        baselineHeight = layoutHeight;
      else baselineHeight = Math.max(layoutHeight, baselineHeight);
      const nativeFrame=sampleMessageKeyboardMotion(nativeMotion,performance.now());
      const bounds = fitMessageViewport({
        layoutHeight, baselineHeight, visualHeight: vv?.height, visualTop: vv?.offsetTop,
        nativeState, nativeVisibleHeight: root.dataset.rivalsMessageEditor === "active" || el.dataset.chatNativeEditor === "true" ? Number(root.dataset.rivalsNativeKeyboardHeight) : undefined, nativeFrame, editing, previouslyOpen,
      });
      lastBounds=bounds;
      previouslyOpen = bounds.keyboard;
      el.style.setProperty("--chat-cover-height", `${bounds.cover}px`);
      el.style.setProperty("--chat-visible-height", `${bounds.height}px`);
      el.style.setProperty("--chat-visible-top", `${bounds.top}px`);
      el.style.setProperty("--chat-keyboard-occlusion", `${Math.max(0,bounds.cover-bounds.height-bounds.top)}px`);
      el.dataset.chatKeyboard = String(bounds.keyboard);
      // Do not rebuild the header/avatar when a portrait keyboard crosses
      // an arbitrary height. Keep compact chrome for short landscape screens.
      el.dataset.chatCompact = String(width > baselineHeight && bounds.height < 560);
      el.dataset.chatNativeEditor = String(root.dataset.rivalsMessageEditor === "active" || (el.dataset.chatNativeEditor === "true" && bounds.keyboard));
      nativeEditor.layout();
      if (list.current && bottom.current) list.current.scrollTop = list.current.scrollHeight;
      if(nativeFrame?.moving)queue();
      else if(nativeFrame&&!bounds.keyboard&&nativeState!=="up"&&!nativeEditor.pending()&&root.dataset.rivalsMessageEditor!=="active")nativeMotion=null;
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    const motion = event => {
      const root=document.documentElement, d=event.detail;
      // Only the native Messages editor needs keyboard interpolation. A
      // browser field follows the actual visualViewport events instead.
      if(!d||!Number.isFinite(d.height)|| (Number.isFinite(d.viewportWidth)&&Math.abs(d.viewportWidth-root.clientWidth)>12) || (!nativeEditor.pending()&&root.dataset.rivalsMessageEditor!=="active"&&el.dataset.chatNativeEditor!=="true"&&!nativeMotion))return;
      // A keyboard frame can arrive ahead of the resize RAF on rotation.
      // Drop the old orientation's trajectory, not the new orientation's
      // first keyboard event.
      if(lastWidth!==root.clientWidth){lastWidth=root.clientWidth;baselineHeight=Math.max(window.innerHeight,root.clientHeight);nativeMotion=null;lastBounds=null;}
      const currentHeight=lastBounds?.height||Math.max(window.innerHeight,root.clientHeight);
      nativeMotion=retargetMessageKeyboardMotion(nativeMotion,d,performance.now(),currentHeight,reduce.matches);
      queue();
    };
    const settle = () => {
      queue();
      retries.forEach(clearTimeout);
      // Some keyboard transitions change the viewport after focus, without dispatching all viewport events.
      retries = [120, 300, 520].map(ms => setTimeout(queue, ms));
    };
    fit();
    vv?.addEventListener("resize", queue);
    vv?.addEventListener("scroll", queue);
    window.addEventListener("resize", queue);
    window.addEventListener("scroll", queue);
    window.addEventListener("rivals:native-keyboard", settle);
    window.addEventListener("rivals:message-keyboard-motion", motion);
    window.addEventListener("rivals:message-editor-state", settle);
    el?.addEventListener("focusin", settle);
    el?.addEventListener("focusout", settle);
    return () => {
      vv?.removeEventListener("resize", queue);
      vv?.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("rivals:native-keyboard", settle);
      window.removeEventListener("rivals:message-keyboard-motion", motion);
      window.removeEventListener("rivals:message-editor-state", settle);
      el?.removeEventListener("focusin", settle);
      el?.removeEventListener("focusout", settle);
      retries.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      clearTimeout(closeTimer.current);
      messageEditor(el)?.blur();
    };
  }, []);
  const dateLabel = (time) => {
    if (!time) return "";
    const d = new Date(time), now = new Date();
    return d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})
      : d.toLocaleDateString([], {month:"short",day:"numeric"});
  };
  const chatRows = [
    ...friends.map(f => { const summary = inbox.find(r=>r.name===f.name) || {};
      return { ...summary, key:f.name, name:f.name, avatar:f.avatar, group:false };
    }),
    ...groups.map(g=>({ ...g,key:`group:${g.id}`,group:true })),
  ].sort((a,b)=>(b.last?.sentAt || b.updatedAt || 0)-(a.last?.sentAt || a.updatedAt || 0) || a.name.localeCompare(b.name));
  const preview = row => row.last ? row.last.deleted ? "Message deleted"
    : `${row.last.sender === me ? "You: " : row.group ? row.last.sender + ": " : ""}${row.last.text}`
    : row.group ? row.members?.join(", ") || "Group conversation" : "Start a conversation";
  const filteredChats = chatRows.filter(row => !search.trim() || (row.name+" "+preview(row)).toLowerCase().includes(search.trim().toLowerCase()));
  const rememberInbox = () => {
    if(!friend&&!creating)inboxScroll.current=surface.current?.querySelector(".message-inbox-list")?.scrollTop||0;
  };
  const openChat = key => {rememberInbox();afterKeyboard(()=>{setLeaving(false);setFriend(key);});};
  useLayoutEffect(()=>{
    // Both the swipe preview and the actual returning inbox must use the
    // last position, not the top of a newly mounted list.
    if(focusInboxSearch.current&&screenKey==="inbox"){
      focusInboxSearch.current=false;
      surface.current?.querySelector('input[type="search"]')?.focus({preventScroll:true});
    }
    const el=sheet.current;
    for(const list of el?.querySelectorAll(".message-inbox-list")||[])list.scrollTop=inboxScroll.current;
  },[screenKey]);
  const currentFriend= friends.find(f=>f.name===friend);
  const unreadTotal=chatRows.reduce((n,row)=>n+(row.unread||0),0);
  const renderInbox = peek => <>
            <label className="messages-search"><Icon name="search" size={19}/><input {...(!peek?nativeEditor.props("search"):{})} type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search" aria-label="Search conversations"/></label>
            <div className="message-inbox-list" aria-label="Conversations">
              {filteredChats.map(row=><button type="button" key={row.key} className={`message-inbox-row ${row.unread ? "unread":""}`} aria-label={`Open conversation with ${row.name}${row.unread ? `, ${row.unread} unread`:""}`} onClick={peek?undefined:()=>openChat(row.key)}>
                {row.group ? <span className="message-group-avatar"><Icon name="friends" size={24}/></span> : <FriendAvatar name={row.name} avatar={row.avatar} size={49}/>}
                <span className="message-inbox-copy"><strong>{row.name}</strong><span>{preview(row)}</span></span>
                <span className="message-inbox-meta"><time>{dateLabel(row.last?.sentAt || row.updatedAt)}</time>
                  {row.unread>0 ? <span className="message-inbox-unread" aria-hidden="true">{row.unread>99?"99+":row.unread}</span> : <Icon name="chevron" size={16}/>}
                </span>
              </button>)}
              {!filteredChats.length && <div className="message-inbox-empty">
                <Icon name="chat" size={30}/>
                <strong>{search ? "No matching conversations" : inboxReady ? "No conversations yet" : "Loading conversations…"}</strong>
                <p className="muted">{search ? "Try another name or message." : inboxReady ? "Add a friend to start a conversation." : "Checking for messages."}</p>
              </div>}
            </div>
  </>;
  return createPortal(
    <div
      ref={sheet}
      className={`modal-backdrop message-sheet messages-screen${scopedGroup?" spectator-group-chat":""}`}
      data-popup-standard="off"
      data-swipe-full-screen=""
      onClickCapture={suppressSwipeClick}
    >
      {(friend || creating) && !directOnly && <section className="panel modal friend-messages message-inbox-peek" aria-hidden="true" inert={true}>
        <header className="message-topbar message-inbox-header"><button type="button" className="icon-button message-back" tabIndex={-1}><Icon name="chevron" size={23}/></button><div className="message-title"><h2>Messages</h2><small>{unreadTotal ? `${unreadTotal} unread` : "Friends and groups"}</small></div><div className="message-header-actions"><button type="button" className="icon-button" disabled={busy || !groupsReady || !friends.length}><Icon name="friends" size={21}/></button></div></header>
        {renderInbox(true)}
      </section>}
      <section
        key={screenKey}
        ref={surface}
        className="panel modal friend-messages"
        data-swipe-full-screen=""
        data-message-local-navigation=""
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-messages-title"
      >
        <header className={`message-topbar ${!friend && !creating ? "message-inbox-header" : "message-conversation-header"}`}>
          <button type="button" className="icon-button message-back" aria-label={!directOnly && (friend || creating) ? "Back to conversations" : "Back"} onClick={goBack}>
            <Icon name="chevron" size={23} />
          </button>
          <div className="message-title">
            <h2 id="friend-messages-title" className={friend || creating ? "sr-only" : undefined}>Messages</h2>
            {creating ? <strong>New group</strong> : friend ? <>
              {groupId ? <span className="message-group-avatar"><Icon name="friends" size={19}/></span>
                : <FriendAvatar name={friend} avatar={currentFriend?.avatar} size={36}/>}
              <strong className="message-direct-recipient" title={group?.name || friend}>{groupId ? group?.name || "Group conversation" : friend}</strong>
            </> : <small>{unreadTotal ? `${unreadTotal} unread` : "Friends and groups"}</small>}
          </div>
          <div className="message-header-actions">
            {!directOnly && !creating && !friend && <button type="button" className="icon-button" aria-label="New group" title="New group"
              disabled={busy || !groupsReady || !friends.length}
              onClick={() => {rememberInbox();afterKeyboard(()=>{setCreating(true);setToolsOpen(false);setError("");});}}>
              <Icon name="friends" size={21} />
            </button>}
            {!!friend && !creating && !scopedGroup && <button type="button" className="icon-button message-options" aria-label="Conversation options"
              aria-expanded={toolsOpen} onClick={() => { setToolsOpen(!toolsOpen); setLeaving(false); }}>•••</button>}
          </div>
        </header>
        {!creating && toolsOpen && (
          <div className="message-chat-tools" data-gesture-lock="" aria-label="Conversation options">
            {friend && <button type="button" className="btn secondary" aria-pressed={muted} onClick={toggleMute}>
              {muted ? "Unmute" : "Mute"}
            </button>}
            {friend && !groupId && onChallenge && <button type="button" className="btn secondary" disabled={busy}
              onClick={() => { setToolsOpen(false); send(null, "Want to battle?", "battle"); }}>Invite to battle</button>}
            {friend && !groupId && onTrade && <button type="button" className="btn secondary" disabled={busy}
              onClick={() => { setToolsOpen(false); send(null, "Want to trade?", "trade"); }}>Invite to trade</button>}
          </div>
        )}
        {!directOnly && !creating && !friend && groupsReady === false && (
          <small className="muted">
            Group messaging is unavailable right now.
          </small>
        )}
        {creating ? (
          <form
            className="message-group-create"
            aria-label="Create friend group"
            onSubmit={createGroup}
          >
            <label>
              Group name
              <input
                {...nativeEditor.props("group")}
                aria-label="Group name"
                value={groupName}
                maxLength={80}
                disabled={busy}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </label>
            <fieldset>
              <legend>Select friends · {members.length}/7</legend>
              {friends.map((f) => (
                <label key={f.name}>
                  <input
                    type="checkbox"
                    checked={members.includes(f.name)}
                    disabled={
                      busy || (!members.includes(f.name) && members.length >= 7)
                    }
                    onChange={() =>
                      setMembers((old) =>
                        old.includes(f.name)
                          ? old.filter((n) => n !== f.name)
                          : [...old, f.name],
                      )
                    }
                  />
                  {f.name}
                </label>
              ))}
            </fieldset>
            <div className="inline-actions">
              <button
                className="btn primary"
                disabled={
                  busy ||
                  !members.length ||
                  !groupName.trim() ||
                  [...groupName.trim()].length > 40
                }
              >
                Create group
              </button>
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={goBack}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : !friend ? (
          <>
            {renderInbox(false)}
          </>
        ) : (
          <>
            {group && toolsOpen && (
              <div className="message-group-heading">
                <strong>{group.name}</strong>
                <small>{group.members.join(", ")}</small>
                {leaving ? (
                  <div className="inline-actions">
                    <span>Leave this group?</span>
                    <button
                      type="button"
                      className="btn danger"
                      disabled={busy}
                      onClick={leaveGroup}
                    >
                      Leave group
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => setLeaving(false)}
                    >
                      Stay
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => setLeaving(true)}
                  >
                    Leave group
                  </button>
                )}
              </div>
            )}
            <div className="message-stream">
              <div
                className="friend-message-list"
                ref={list}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  bottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
                  setAway(!bottom.current);
                }}
                role="log"
                aria-live="polite"
                aria-relevant="additions text"
                aria-label="Conversation"
              >
                {older && (
                  <button
                    className="btn secondary"
                    disabled={busy}
                    onClick={loadOlder}
                  >
                    Older messages
                  </button>
                )}
                {rows.map((r, index) => {
                  const mine = r.sender === me,
                    open = selected === r.id && !r.deleted;
                  const grouped = {};
                  for (const x of r.reactions || []) (grouped[x.emoji] ||= []).push(x.user);
                  const previous=rows[index-1];
                  const separator=!previous || r.sentAt - previous.sentAt >= 30*60*1000 || new Date(r.sentAt).toDateString()!==new Date(previous.sentAt).toDateString();
                  return (
                    <React.Fragment key={r.id}>
                    {separator && <div className="message-date-separator"><time dateTime={new Date(r.sentAt).toISOString()}>{new Date(r.sentAt).toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} · {new Date(r.sentAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time></div>}
                    <article
                      className={`friend-message ${mine ? "mine" : ""} ${r.deleted ? "deleted" : ""} ${r.kind && r.kind !== "text" ? "invite" : ""}`}
                      title={new Date(r.sentAt).toLocaleString()}
                    >
                      <strong className={!groupId || mine ? "sr-only" : undefined}>{mine ? "You" : r.sender}</strong>
                      {r.deleted ? (
                        <p className="muted"><em>Message deleted</em></p>
                      ) : (
                        <p
                          onClick={() => {
                            const held = messageHold.current?.id === r.id && messageHold.current?.held;
                            cancelMessageHold();
                            setSelected(held ? r.id : open ? null : r.id);
                          }}
                          style={{ cursor: "pointer", ...(groupId && { WebkitTouchCallout: "none", userSelect: "none" }) }}
                          {...(groupId && {
                            onContextMenu: event => { event.preventDefault(); setSelected(r.id); },
                            onPointerDown: event => {
                              if (event.pointerType !== "touch") return;
                              cancelMessageHold();
                              const hold = { id: r.id, x: event.clientX, y: event.clientY, held: false };
                              hold.timer = setTimeout(() => { hold.held = true; setSelected(r.id); }, 450);
                              messageHold.current = hold;
                            },
                            onPointerMove: event => {
                              const hold = messageHold.current;
                              if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 10) cancelMessageHold();
                            },
                            onPointerUp: () => clearTimeout(messageHold.current?.timer),
                            onPointerCancel: cancelMessageHold,
                          })}
                        >
                          {r.text}
                        </p>
                      )}
                      {!r.deleted && !mine && r.kind === "battle" && onChallenge && (
                        <button type="button" className="btn primary" onClick={() => { blurEditor(); onChallenge(r.sender); }}>
                          Battle {r.sender}
                        </button>
                      )}
                      {!r.deleted && !mine && r.kind === "trade" && onTrade && (
                        <button type="button" className="btn primary" onClick={() => { blurEditor(); onTrade(r.sender); }}>
                          Trade with {r.sender}
                        </button>
                      )}
                      {!!Object.keys(grouped).length && (
                        <div className="message-reactions" aria-label="Reactions">
                          {Object.entries(grouped).map(([emoji, users]) => (
                            <span key={emoji} title={users.join(", ")}>
                              {emoji}
                              {users.length > 1 ? ` ${users.length}` : ""}
                            </span>
                          ))}
                        </div>
                      )}
                      {open && (
                        <div className="message-actions" data-gesture-lock="" role="group" aria-label="Message actions">
                          {REACTIONS.map((emoji) => (
                            <button key={emoji} type="button" className="btn secondary" aria-label={`React ${emoji}`} onClick={() => react(r.id, emoji)}>
                              {emoji}
                            </button>
                          ))}
                          {mine && !groupId && (
                            <button type="button" className="btn danger" onClick={() => remove(r.id)}>
                              Delete
                            </button>
                          )}
                        </div>
                      )}
                      <time className={open ? "message-timestamp" : "sr-only"} dateTime={new Date(r.sentAt).toISOString()}>
                        {new Date(r.sentAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </time>
                    </article>
                    </React.Fragment>
                  );
                })}
                {!rows.length && <p className="muted message-empty">
                  {!friend ? "Add a friend to start a conversation." : loading ? "Loading messages…" : loadError ? "Couldn’t load this conversation." : "No messages yet."}
                </p>}
              </div>
              {away && <button type="button" className="btn secondary message-jump" onClick={jump}>Jump to latest ↓</button>}
            </div>
            {typing && !groupId && <small className="muted message-typing">{friend} is typing…</small>}
            {repliesOpen && !!friend && (
              <div className="message-quick-replies" data-gesture-lock="" role="group" aria-label="Quick replies">
                {QUICK_REPLIES.map((q) => (
                  <button key={q} type="button" className="btn secondary" disabled={busy} onClick={() => send(null, q)}>{q}</button>
                ))}
              </div>
            )}
            {actionError && <p role="alert" className="message-error">{actionError}</p>}
            <form className="message-composer" onSubmit={send}>
              <button type="button" className="icon-button message-replies-toggle" aria-label="Quick replies"
                aria-expanded={repliesOpen} disabled={!friend || busy} onClick={() => setRepliesOpen(!repliesOpen)}><Icon name="plus" size={18} /></button>
              <textarea
                {...nativeEditor.props("message")}
                ref={composer}
                value={draft}
                disabled={!friend}
                onChange={(e) => onDraft(e.target.value)}
                maxLength={1000}
                rows={1}
                placeholder="Message"
                aria-label="Message"
              />
              <button className="btn primary message-send" aria-label="Send"
                onPointerDown={(e) => { if (nativeEditor.active === "message" || document.activeElement === composer.current) e.preventDefault(); }}
                disabled={busy || !friend || !draft.trim() || [...draft.trim()].length > 500}>
                <span aria-hidden="true">↑</span>
              </button>
              {[...draft.trim()].length > 450 && <small className="message-limit">{[...draft.trim()].length}/500</small>}
            </form>
          </>
        )}
        {creating && error && <p role="alert">{error}</p>}
      </section>
    </div>,
    document.body,
  );
}
