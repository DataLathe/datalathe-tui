import React, { useRef, useState } from "react";
import { useInput } from "ink";
import { TextInput } from "@inkjs/ui";

interface HistoryTextInputProps {
  /** Newest first. */
  history: string[];
  defaultValue?: string;
  placeholder?: string;
  isDisabled?: boolean;
  onChange?: (value: string) => void;
  onSubmit: (value: string) => void;
}

/** A text input where the up and down arrows step through earlier entries. */
export function HistoryTextInput({
  history,
  defaultValue = "",
  placeholder,
  isDisabled = false,
  onChange,
  onSubmit,
}: HistoryTextInputProps) {
  const [position, setPosition] = useState(-1);
  const [shown, setShown] = useState(defaultValue);
  const [inputKey, setInputKey] = useState(0);
  const draft = useRef(defaultValue);

  const show = (next: number) => {
    const value = next === -1 ? draft.current : history[next];
    setPosition(next);
    setShown(value);
    setInputKey((k) => k + 1);
    onChange?.(value);
  };

  useInput(
    (_input, key) => {
      if (key.upArrow && position < history.length - 1) show(position + 1);
      else if (key.downArrow && position > -1) show(position - 1);
    },
    { isActive: !isDisabled && history.length > 0 },
  );

  return (
    <TextInput
      key={inputKey}
      placeholder={placeholder}
      defaultValue={shown}
      isDisabled={isDisabled}
      onChange={(value) => {
        draft.current = value;
        setPosition(-1);
        onChange?.(value);
      }}
      onSubmit={onSubmit}
    />
  );
}
