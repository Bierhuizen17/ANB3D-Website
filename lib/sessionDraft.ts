"use client";

import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

const SESSION_ID_KEY = "anb3d:tab-session:v1";
const DRAFT_VERSION = 1;

interface DraftEnvelope {
  version: number;
  tool: string;
  updatedAt: number;
  value: unknown;
}

interface DraftStatus {
  key: string;
  message: string;
  error: boolean;
}

function isDraftEnvelope(value: unknown): value is DraftEnvelope {
  return typeof value === "object" && value !== null
    && "version" in value && "tool" in value && "updatedAt" in value && "value" in value
    && typeof value.version === "number" && typeof value.tool === "string"
    && typeof value.updatedAt === "number";
}

export function getTabSessionId() {
  const saved = sessionStorage.getItem(SESSION_ID_KEY);
  if (saved) return saved;
  const id = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  sessionStorage.setItem(SESSION_ID_KEY, id);
  return id;
}

export function useSessionDraft<T>(
  tool: string,
  initialValue: T,
  validate: (value: unknown) => value is T,
) {
  const key = `anb3d:session-draft:v${DRAFT_VERSION}:${tool}`;
  const [entry, setEntry] = useState({ key: "", value: initialValue });
  const [status, setStatus] = useState<DraftStatus>({ key: "", message: "", error: false });
  const [session, setSession] = useState({ key: "", id: "" });
  const ready = entry.key === key;
  const value = ready ? entry.value : initialValue;
  const message = status.key === key ? status.message : "";
  const error = status.key === key && status.error;
  const sessionId = session.key === key ? session.id : "";

  const setValue: Dispatch<SetStateAction<T>> = (update) => {
    setEntry((previous) => {
      const current = previous.key === key ? previous.value : initialValue;
      const next = typeof update === "function"
        ? (update as (previous: T) => T)(current)
        : update;
      return { key, value: next };
    });
  };

  useEffect(() => {
    let restored = initialValue;
    let draftMessage = "Wijzigingen worden automatisch in deze tab bewaard.";
    let draftError = false;
    let tabId = "";

    try {
      tabId = getTabSessionId();
    } catch (cause) {
      console.error(`De tabsessie voor ${tool} kon niet worden gestart.`, cause);
      draftMessage = "Sessiebewaring is niet beschikbaar in deze browser.";
      draftError = true;
    }

    try {
      const saved = sessionStorage.getItem(key);
      if (saved) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(saved);
        } catch (cause) {
          console.error(`De sessie-instellingen voor ${tool} zijn beschadigd.`, cause);
          sessionStorage.removeItem(key);
          draftMessage = "Beschadigde sessie-instellingen zijn gewist; standaardinstellingen zijn actief.";
          draftError = true;
        }

        if (parsed !== undefined) {
          if (isDraftEnvelope(parsed) && parsed.version === DRAFT_VERSION
            && parsed.tool === tool && validate(parsed.value)) {
            restored = parsed.value;
            draftMessage = "Wijzigingen uit deze tab-sessie zijn hersteld.";
            draftError = false;
          } else {
            sessionStorage.removeItem(key);
            draftMessage = "Ongeldige sessie-instellingen zijn gewist; standaardinstellingen zijn actief.";
            draftError = true;
          }
        }
      }
    } catch (cause) {
      console.error(`De sessie-instellingen voor ${tool} konden niet worden gelezen.`, cause);
      draftMessage = "Sessie-instellingen konden niet worden gelezen; wijzigingen worden niet bewaard.";
      draftError = true;
    }

    setEntry({ key, value: restored });
    setStatus({ key, message: draftMessage, error: draftError });
    setSession({ key, id: tabId });
  }, [key, tool, validate]);

  useEffect(() => {
    if (!ready) return;
    const save = () => {
      try {
        const draft: DraftEnvelope = { version: DRAFT_VERSION, tool, updatedAt: Date.now(), value };
        sessionStorage.setItem(key, JSON.stringify(draft));
      } catch (cause) {
        console.error(`De sessie-instellingen voor ${tool} konden niet worden bewaard.`, cause);
        setStatus({
          key,
          message: "Opslaan in deze sessie is mislukt; exporteer je ontwerp of bewaar het handmatig.",
          error: true,
        });
      }
    };

    save();
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
    };
  }, [key, tool, value, ready]);

  return { value, setValue, ready, message, error, sessionId };
}
