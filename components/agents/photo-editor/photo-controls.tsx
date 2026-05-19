"use client";
import { Box, Stack, Text, Slider, SimpleGrid, Switch, UnstyledButton } from "@mantine/core";
import type { Action, EditorState, PresetName, SliderKey } from "./types";
import { PRESETS, PRESET_LABELS } from "./presets";

interface Props {
  state: EditorState;
  dispatch: React.Dispatch<Action>;
}

const SLIDERS: { key: SliderKey; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Luminosité", min: -100, max: 100 },
  { key: "contrast", label: "Contraste", min: -100, max: 100 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "hue", label: "Teinte", min: -100, max: 100 },
  { key: "exposure", label: "Exposition", min: -100, max: 100 },
  { key: "sharpness", label: "Netteté", min: 0, max: 100 },
];

export function PhotoControls({ state, dispatch }: Props) {
  return (
    <Stack gap={0}>
      <Box px="md" py="sm" style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Presets
        </Text>
        <SimpleGrid cols={2} spacing="xs">
          {(Object.keys(PRESETS) as PresetName[]).map((p) => {
            const active = state.activePreset === p;
            return (
              <UnstyledButton
                key={p}
                onClick={() => dispatch({ type: "applyPreset", preset: p })}
                aria-pressed={active}
                style={{
                  padding: "8px 10px",
                  fontSize: 12,
                  fontWeight: 500,
                  borderRadius: 6,
                  border: `1px solid ${active ? "#0f172a" : "#e2e8f0"}`,
                  background: active ? "#0f172a" : "#fff",
                  color: active ? "#fff" : "#0f172a",
                  textAlign: "center",
                  cursor: "pointer",
                }}
              >
                {PRESET_LABELS[p]}
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
      </Box>

      <Box px="md" py="sm" style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Ajustements
        </Text>
        <Stack gap="sm">
          {SLIDERS.map(({ key, label, min, max }) => (
            <Box key={key}>
              <Box style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }} mb={4}>
                <Text size="sm" c="dark.7">{label}</Text>
                <Text size="xs" c="dimmed" ff="monospace" style={{ minWidth: 30, textAlign: "right" }}>
                  {state[key] > 0 ? `+${state[key]}` : state[key]}
                </Text>
              </Box>
              <Slider
                value={state[key] as number}
                min={min}
                max={max}
                onChange={(v) => dispatch({ type: "setSlider", key, value: v })}
                label={null}
                aria-label={`Ajustement de ${label.toLowerCase()}`}
                size="sm"
              />
            </Box>
          ))}
        </Stack>
      </Box>

      <Box px="md" py="sm">
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Options
        </Text>
        <Switch
          checked={state.grayscale}
          onChange={() => dispatch({ type: "toggleGrayscale" })}
          label="Noir & blanc"
          size="sm"
        />
      </Box>
    </Stack>
  );
}
