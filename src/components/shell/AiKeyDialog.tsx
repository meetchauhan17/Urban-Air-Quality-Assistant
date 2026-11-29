"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button, Field } from "@/components/ui";
import { useAppState } from "@/components/shell/AppStateProvider";

export function AiKeyDialog() {
  const {
    isKeyDialogOpen,
    closeKeyDialog,
    hasUserKey,
    setUserKey,
    clearUserKey,
  } = useAppState();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [inputKey, setInputKey] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (isKeyDialogOpen) {
      openerRef.current = document.activeElement as HTMLElement | null;
      setError(undefined);
      if (typeof dlg.showModal === "function" && !dlg.open) {
        dlg.showModal();
      }
    } else {
      if (dlg.open && typeof dlg.close === "function") {
        dlg.close();
      }
      if (openerRef.current && typeof openerRef.current.focus === "function") {
        openerRef.current.focus();
      }
    }
  }, [isKeyDialogOpen]);

  const handleClose = () => {
    setInputKey("");
    setError(undefined);
    closeKeyDialog();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputKey.trim();
    if (
      trimmed.length < 20 ||
      trimmed.length > 200 ||
      !/^[A-Za-z0-9_-]+$/.test(trimmed)
    ) {
      setError(
        "Enter a valid Groq API key (20–200 alphanumeric, underscore, or hyphen characters).",
      );
      return;
    }
    setUserKey(trimmed);
    setInputKey("");
    setError(undefined);
    closeKeyDialog();
  };

  const handleRemove = () => {
    clearUserKey();
    setInputKey("");
    setError(undefined);
    closeKeyDialog();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="ai-key-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      className="w-full max-w-md rounded-card border border-rule bg-surface p-6 text-ink backdrop:bg-ink/40"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <h2 id="ai-key-dialog-title" className="text-xl font-bold text-ink">
            Use your own Groq API key
          </h2>
          <Button variant="quiet" size="sm" onClick={handleClose}>
            Close
          </Button>
        </div>

        <p className="text-sm text-secondary">
          Your key is kept only in this browser tab&apos;s memory, is sent only
          with AI requests and is never stored.
        </p>

        <form onSubmit={handleSave} className="space-y-4">
          <Field
            type="password"
            label="Groq API key"
            value={inputKey}
            onChange={(e) => setInputKey(e.target.value)}
            placeholder="Paste your Groq API key"
            autoComplete="off"
            error={error}
            helperText={
              hasUserKey
                ? "A personal key is currently active in this tab."
                : "Leave empty and save nothing if you prefer built-in rules."
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex gap-2">
              <Button type="submit" variant="primary">
                Save key
              </Button>
              {hasUserKey && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleRemove}
                >
                  Remove key
                </Button>
              )}
            </div>
            <Button type="button" variant="quiet" onClick={handleClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
