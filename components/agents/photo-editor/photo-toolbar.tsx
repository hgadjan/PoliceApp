"use client";
import { Group, Button } from "@mantine/core";
import { IconRotate, IconRotateClockwise, IconFlipHorizontal, IconRefresh } from "@tabler/icons-react";
import type { Action } from "./types";

interface Props {
  dispatch: React.Dispatch<Action>;
  mirrorActive: boolean;
}

export function PhotoToolbar({ dispatch, mirrorActive }: Props) {
  return (
    <Group gap="xs" justify="space-between" mt="md" style={{ width: "100%" }}>
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRotate size={14} />}
          onClick={() => dispatch({ type: "rotate", dir: "left" })}
        >
          90° gauche
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRotateClockwise size={14} />}
          onClick={() => dispatch({ type: "rotate", dir: "right" })}
        >
          90° droite
        </Button>
        <Button
          size="xs"
          variant={mirrorActive ? "filled" : "default"}
          color={mirrorActive ? "dark" : undefined}
          leftSection={<IconFlipHorizontal size={14} />}
          onClick={() => dispatch({ type: "toggleMirror" })}
        >
          Miroir
        </Button>
      </Group>
      <Button
        size="xs"
        variant="subtle"
        color="red"
        leftSection={<IconRefresh size={14} />}
        onClick={() => dispatch({ type: "reset" })}
      >
        Reset
      </Button>
    </Group>
  );
}
