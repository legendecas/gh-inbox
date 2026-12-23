import { type StateType, kStateType } from "../../common/github-constants.ts";
import type {
  ClosedThreadSelection,
  ThreadEndpoint,
  ThreadItem,
  ThreadListOptions,
} from "../../common/ipc/threads.ts";
import { type ThreadFilter, kPageSize } from "../../common/presets.ts";
import { parseStringListStr } from "../../common/string-list.ts";
import type { Prisma } from "../database/prisma.ts";
import type { IService, IpcHandle } from "../service-manager.ts";

export class ThreadsService implements IService, ThreadEndpoint {
  namespace = "threads";

  #db: Prisma;
  constructor(db: Prisma) {
    this.#db = db;
  }

  wire(ipcHandle: IpcHandle) {
    ipcHandle.wire("list", this.list);
    ipcHandle.wire("countClosed", this.countClosed);
    ipcHandle.wire("archive", this.archive);
    ipcHandle.wire("markAsRead", this.markAsRead);
    ipcHandle.wire("bookmark", this.bookmark);
  }

  async list(options: ThreadListOptions) {
    const filter: ThreadFilter = {
      AND: [
        { endpoint_id: options.endpointId },
        options.filter ?? { archived: false },
      ],
    };

    const count = await this.#db.instance.thread.count({
      where: filter,
    });
    const threads = await this.#db.instance.thread.findMany({
      where: filter,
      orderBy: { updated_at: "desc" },
      skip: ((options.page ?? 1) - 1) * (options.pageSize ?? kPageSize),
      take: options.pageSize ?? kPageSize,
    });
    const threadItems: ThreadItem[] = await Promise.all(
      threads.map(async (thread) => {
        const subject = await this.#db.instance.subject.findFirst({
          omit: { requested_reviewers: true, requested_teams: true },
          where: {
            endpoint_id: options.endpointId,
            number: thread.subject_number,
            repository_id: thread.repository_id,
          },
        });
        const labels =
          subject == null
            ? []
            : await this.#db.instance.label.findMany({
                where: {
                  endpoint_id: options.endpointId,
                  id: { in: parseStringListStr(subject.label_ids) },
                },
              });
        const state = (
          subject?.merged === true
            ? kStateType.merged
            : subject?.closed_at
              ? kStateType.closed
              : subject?.is_draft === true
                ? kStateType.draft
                : (subject?.state ?? kStateType.open)
        ) as StateType;

        return {
          ...thread,
          state,
          labels,
          html_url: subject?.html_url ?? "",
          user_login: subject?.user_login ?? "",
        };
      }),
    );
    return {
      totalCount: count,
      threads: threadItems,
    };
  }

  private closedFilter(filter: ThreadFilter): ThreadFilter {
    return {
      AND: [filter],
      subject: {
        OR: [
          { merged: true },
          { closed_at: { not: null } },
          { is_draft: false, state: { in: ["closed", "merged"] } },
        ],
      },
    };
  }

  async countClosed(endpointId: number, filter: ThreadFilter) {
    return this.#db.instance.thread.count({
      where: { endpoint_id: endpointId, ...this.closedFilter(filter) },
    });
  }

  async archive(endpointId: number, threads: string[] | ClosedThreadSelection) {
    const selection: ThreadFilter = Array.isArray(threads)
      ? { id: { in: threads } }
      : {
          OR: [
            {
              ...this.closedFilter(threads.filter),
              id: { notIn: threads.excluded },
            },
            { id: { in: threads.included } },
          ],
        };
    await this.#db.instance.thread.updateMany({
      where: { endpoint_id: endpointId, ...selection },
      data: { archived: true, archived_at: new Date() },
    });
  }

  async markAsRead(endpointId: number, threads: string[]) {
    await this.#db.instance.thread.updateMany({
      where: { endpoint_id: endpointId, id: { in: threads } },
      data: { unread: false, last_read_at: new Date() },
    });
  }

  async bookmark(
    endpointId: number,
    threads: string[],
    markAsBookmark: boolean,
  ) {
    await this.#db.instance.thread.updateMany({
      where: { endpoint_id: endpointId, id: { in: threads } },
      data: {
        bookmarked: markAsBookmark,
        bookmarked_at: markAsBookmark ? new Date() : null,
      },
    });
  }
}
