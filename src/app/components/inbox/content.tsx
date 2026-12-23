import { Pagination } from "@primer/react";
import React, { useEffect, useState } from "react";

import { kPageSize } from "../../../common/presets";
import { useFilterContext } from "../../hooks/use-filter";
import { useThreadsContext } from "../../hooks/use-threads";
import "./content.css";
import { Header } from "./header";
import { ThreadItem } from "./thread-item";

const kOpenStates = ["open", "draft"];

export function Content() {
  const { searchKey } = useThreadsContext();
  return <SearchResults key={searchKey} />;
}

function SearchResults() {
  const { currentPage, setCurrentPage } = useFilterContext();
  const { threads, totalCount, countClosed, filterQuery } = useThreadsContext();
  const [closedCount, setClosedCount] = useState(0);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [selectedSet, setSelected] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<"manual" | "page" | "loading" | "search">(
    "manual",
  );

  function clearSelection() {
    setScope("manual");
    setExcluded(new Set());
    setClosedCount(0);
    setSelected(new Set());
  }

  const onThreadSelected = (
    threadId: string,
    checked: boolean,
    state: string,
  ) => {
    if (scope === "loading") return;
    if (scope === "page") setScope("manual");
    const selected = new Set(selectedSet);
    const exceptions = new Set(excluded);
    if (scope === "search" && !kOpenStates.includes(state)) {
      selected.delete(threadId);
      if (checked) exceptions.delete(threadId);
      else exceptions.add(threadId);
    } else {
      exceptions.delete(threadId);
      if (checked) selected.add(threadId);
      else selected.delete(threadId);
    }
    setSelected(selected);
    setExcluded(exceptions);
  };

  const selectClosedThreads = async () => {
    if (scope === "search") return clearSelection();
    if (scope === "page") {
      setScope("loading");
      try {
        setClosedCount(await countClosed());
        setSelected(new Set());
        setScope("search");
      } catch (error) {
        setScope("page");
        console.error("Error selecting closed threads:", error);
      }
      return;
    }
    const closedThreads = threads.filter(
      (thread) => !kOpenStates.includes(thread.state),
    );
    closedThreads.forEach((thread) => {
      selectedSet.add(thread.id);
    });
    setSelected(new Set(selectedSet));
    setScope("page");
  };

  const threadIds = threads.map((thread) => thread.id).join(",");
  useEffect(() => {
    setScope((scope) => (scope === "page" ? "manual" : scope));
  }, [currentPage]);

  useEffect(() => {
    if (scope === "search" || scope === "loading") return;
    const visibleThreadIds = new Set(threadIds.split(","));
    setSelected(
      (selected) =>
        new Set([...selected].filter((id) => visibleThreadIds.has(id))),
    );
  }, [threadIds, scope]);

  return (
    <div className="threads-content">
      <div className="threads-toolbar">
        <Header
          selectedThreads={
            scope === "search"
              ? {
                  filter: filterQuery,
                  excluded: [...excluded],
                  included: [...selectedSet],
                }
              : [...selectedSet]
          }
          selectedCount={closedCount - excluded.size + selectedSet.size}
          selectionScope={scope}
          clearSelection={clearSelection}
          selectClosedThreads={selectClosedThreads}
        />
      </div>

      <div className="threads-list">
        <table className="threads-table w-full">
          <tbody>
            {threads.map((thread) => (
              <ThreadItem
                key={thread.id}
                thread={thread}
                selected={
                  selectedSet.has(thread.id) ||
                  (scope === "search" &&
                    !kOpenStates.includes(thread.state) &&
                    !excluded.has(thread.id))
                }
                setSelected={(id, checked) =>
                  onThreadSelected(id, checked, thread.state)
                }
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="threads-pagination">
        <Pagination
          pageCount={Math.ceil(totalCount / kPageSize)}
          currentPage={currentPage}
          onPageChange={(_event, number) => {
            setCurrentPage(number);
          }}
          showPages={{ narrow: false }}
        />
      </div>
    </div>
  );
}
