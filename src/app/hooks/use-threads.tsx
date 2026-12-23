import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { ThreadItem, ThreadListResult } from "../../common/ipc/threads.js";
import { FilterBuilder } from "../../common/search-builder/filter-builder.js";
import { SearchParser } from "../../common/search-builder/search-parser.js";
import { useCurrentEndpointContext } from "./use-current-endpoint.js";
import { useFilterContext } from "./use-filter.js";

export const ThreadsContext = createContext({
  searchKey: "",
  totalCount: 0,
  threads: [] as ThreadItem[],
  filterQuery: {},
  countClosed: async () => 0,
  updateTime: Date.now(),
  refreshThreads: () => {
    /* no-op */
  },
});

export function useThreadsContext() {
  return useContext(ThreadsContext);
}

export function ThreadsProvider({ children }: React.PropsWithChildren) {
  const ctx = useCurrentEndpointContext();
  const { filter, currentPage: page, pageSize } = useFilterContext();
  const searchKey = JSON.stringify([ctx.endpointId, filter]);
  const [result, setResult] = useState<
    ThreadListResult & { searchKey: string }
  >();

  const filterQuery = useMemo(() => {
    const searchParser = new SearchParser();
    const filterBuilder = new FilterBuilder();
    const parsedFilter = searchParser.parse(filter);
    return filterBuilder.fromRecord(parsedFilter).build();
  }, [filter]);

  useEffect(() => {
    let active = true;
    console.log(
      "Fetching threads with filter:",
      filterQuery,
      "page:",
      page,
      "pageSize:",
      pageSize,
    );
    const fetch = async () => {
      try {
        const data = await window.ipc.invoke("threads", "list", {
          page,
          pageSize,
          filter: filterQuery,
          endpointId: ctx.endpointId,
        });
        if (active) setResult({ ...data, searchKey });
      } catch (error) {
        console.error("Error fetching threads:", error);
      }
    };

    fetch();
    return () => {
      active = false;
    };
  }, [ctx.updateTime, ctx.endpointId, filterQuery, page, pageSize, searchKey]);

  const current = result?.searchKey === searchKey ? result : undefined;
  return (
    <ThreadsContext.Provider
      value={{
        threads: current?.threads ?? [],
        searchKey,
        filterQuery,
        countClosed: () =>
          window.ipc.invoke(
            "threads",
            "countClosed",
            ctx.endpointId,
            filterQuery,
          ),
        totalCount: current?.totalCount ?? 0,
        updateTime: ctx.updateTime,
        refreshThreads: () => ctx.refresh(),
      }}
    >
      {children}
    </ThreadsContext.Provider>
  );
}
