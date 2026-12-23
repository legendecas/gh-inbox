import { ArchiveIcon, CheckboxIcon, SyncIcon } from "@primer/octicons-react";
import {
  Button,
  ButtonGroup,
  IconButton,
  PageHeader,
  RelativeTime,
  Text,
} from "@primer/react";
import React from "react";

import type { ClosedThreadSelection } from "../../../common/ipc/threads";
import { useCurrentEndpointContext } from "../../hooks/use-current-endpoint";
import { useEndpointsContext } from "../../hooks/use-endpoints";
import "./header.css";

export function Header({
  selectedThreads,
  selectedCount,
  selectionScope,
  clearSelection,
  selectClosedThreads,
}: {
  selectedThreads: string[] | ClosedThreadSelection;
  selectedCount: number;
  selectionScope: "manual" | "page" | "loading" | "search";
  clearSelection: () => void;
  selectClosedThreads: () => void;
}) {
  const ctx = useCurrentEndpointContext();
  const { endpoints } = useEndpointsContext();
  const endpoint = endpoints.find((e) => e.id === ctx.endpointId);

  async function archiveThreads() {
    await window.ipc.invoke(
      "threads",
      "archive",
      ctx.endpointId,
      selectedThreads,
    );
    clearSelection();
    ctx.refresh();
  }

  return (
    <PageHeader role="banner" aria-label="Banner" className="inbox-header">
      <PageHeader.TitleArea>
        <PageHeader.Title>
          <div className="flex flex-row items-center gap-x-[8px]">
            <ButtonGroup>
              <IconButton
                icon={CheckboxIcon}
                aria-label={
                  {
                    manual: "Select closed threads on this page",
                    page: "Select all closed threads in this search",
                    loading: "Selecting closed threads",
                    search: "Clear selection",
                  }[selectionScope]
                }
                disabled={selectionScope === "loading"}
                onClick={selectClosedThreads}
              />

              <Button
                onClick={archiveThreads}
                disabled={selectionScope === "loading" || selectedCount <= 0}
                leadingVisual={<ArchiveIcon size={16} />}
              >
                {selectionScope === "search" ? "Archive all" : "Archive"}
                {selectedCount > 0 && ` (${selectedCount})`}
              </Button>
            </ButtonGroup>
          </div>
        </PageHeader.Title>
      </PageHeader.TitleArea>

      <PageHeader.LeadingAction></PageHeader.LeadingAction>

      <PageHeader.TrailingAction>
        <div className="flex flex-row items-center gap-x-[8px]">
          <IconButton
            icon={SyncIcon}
            aria-label="Refresh"
            onClick={() => ctx.refresh()}
          />
          <PageHeader.Description className="inbox-header-description">
            <Text>
              Last Sync · <RelativeTime date={endpoint?.last_run} />
            </Text>
          </PageHeader.Description>
        </div>
      </PageHeader.TrailingAction>

      <PageHeader.Actions></PageHeader.Actions>
    </PageHeader>
  );
}
