import type { TextPreset } from "@solo-ledger/shared";

import { Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type TextPresetManagerProps = {
  title: string;
  description: string;
  placeholderLabel: string;
  placeholderContent: string;
  presets: TextPreset[];
  onChange: (nextPresets: TextPreset[]) => void;
};

export function TextPresetManager({
  title,
  description,
  placeholderLabel,
  placeholderContent,
  presets,
  onChange,
}: TextPresetManagerProps) {
  const [label, setLabel] = useState("");
  const [content, setContent] = useState("");

  function handleAdd() {
    const trimmedLabel = label.trim();
    const trimmedContent = content.trim();
    if (!trimmedLabel || !trimmedContent)
      return;

    const next: TextPreset[] = [
      ...presets,
      {
        id: crypto.randomUUID(),
        label: trimmedLabel,
        content: trimmedContent,
        isDefault: presets.length === 0,
      },
    ];
    onChange(next);
    setLabel("");
    setContent("");
  }

  function handleSetDefault(id: string) {
    onChange(
      presets.map(p => ({
        ...p,
        isDefault: p.id === id,
      })),
    );
  }

  function handleRemove(id: string) {
    const filtered = presets.filter(p => p.id !== id);
    if (filtered.length > 0 && !filtered.some(p => p.isDefault)) {
      filtered[0] = { ...filtered[0]!, isDefault: true };
    }
    onChange(filtered);
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      {presets.length > 0 && (
        <div className="space-y-2">
          {presets.map(preset => (
            <div
              key={preset.id}
              className="flex items-start justify-between gap-3 rounded-md border bg-card p-3 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{preset.label}</span>
                  {preset.isDefault && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                      Default
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-muted-foreground">{preset.content}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!preset.isDefault && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    title="Set as default"
                    onClick={() => handleSetDefault(preset.id)}
                  >
                    <Star className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  title="Remove preset"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => handleRemove(preset.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 pt-1">
        <Input
          value={label}
          onChange={e => setLabel(e.target.value)}
          placeholder={placeholderLabel}
          className="h-8 text-xs"
        />
        <Textarea
          rows={2}
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={placeholderContent}
          className="text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!label.trim() || !content.trim()}
          onClick={handleAdd}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Add Preset
        </Button>
      </div>
    </div>
  );
}
