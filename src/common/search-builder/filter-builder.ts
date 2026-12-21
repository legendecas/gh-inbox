import type { ThreadFilter } from "../presets";

const kTypeMap = {
  issue: "Issue",
  pull: "PullRequest",
  discussion: "Discussion",
} as Record<string, string>;

export const kTypeReverseMap = Object.fromEntries(
  Object.entries(kTypeMap).map(([key, value]) => [value, key]),
);

export class FilterBuilder {
  #archived = false;
  #filters: ThreadFilter[] = [];

  fromRecord(record: Record<string, string[]>): this {
    // eslint-disable-next-line prefer-const
    for (let [key, values] of Object.entries(record)) {
      if (key === "$keyword") {
        // Split on whitespace into individual AND terms.
        const terms = values[0].split(/\s+/).filter(Boolean);
        for (const term of terms) {
          this.#filters.push({
            subject_title: { contains: term },
          });
        }
        continue;
      }

      if (key === "archived") {
        this.filterArchived(values[0] === "true");
        continue;
      }

      const negative = key.at(0) === "-";
      if (negative) {
        key = key.slice(1);
      }

      let filter: ThreadFilter | undefined;
      if (key === "repo") {
        filter = this.filterRepoName(values[0]);
      } else if (key === "repo_id") {
        filter = this.filterRepo(values[0]);
      } else if (key === "owner") {
        filter = this.filterOwnerName(values[0]);
      } else if (key === "author") {
        filter = this.filterAuthor(values[0]);
      } else if (key === "bot") {
        filter = this.filterBot(values[0] === "true");
      } else if (key === "unread") {
        filter = this.filterUnread(values[0] === "true");
      } else if (key === "bookmarked") {
        filter = this.filterBookmarked(values[0] === "true");
      } else if (key === "states" || key === "state") {
        filter = this.filterStates(values);
      } else if (key === "types" || key === "type") {
        filter = this.filterTypes(values);
      } else if (key === "labels" || key === "label") {
        filter = this.filterLabels(values);
      } else if (key === "reasons" || key === "reason") {
        filter = this.filterReasons(values);
      } else if (key === "review-requested" && values[0] === "me") {
        filter = { subject: { review_requested_from_me: true } };
      }

      if (filter == null) {
        continue;
      }

      if (negative) {
        filter = {
          NOT: filter,
        };
      }
      this.#filters.push(filter);
    }
    return this;
  }

  private filterArchived(archived = false): this {
    this.#archived = archived;
    return this;
  }

  private filterUnread(unread = true): ThreadFilter {
    return { unread };
  }

  private filterBookmarked(bookmarked = true): ThreadFilter {
    return { bookmarked };
  }

  private filterRepo(repoId: string): ThreadFilter {
    return {
      repository_id: repoId,
    };
  }

  private filterRepoName(repoName: string): ThreadFilter {
    return {
      repository: {
        full_name: repoName,
      },
    };
  }

  private filterOwnerName(owner: string): ThreadFilter {
    return {
      repository: {
        owner: {
          login: owner,
        },
      },
    };
  }

  private filterBot(isBot: boolean): ThreadFilter {
    const filter = [
      {
        subject: {
          user_login: {
            endsWith: "[bot]",
          },
        },
      },
      {
        subject: {
          user_login: {
            endsWith: "-bot",
          },
        },
      },
    ];

    if (!isBot) {
      return {
        NOT: {
          OR: filter,
        },
      };
    }
    return {
      OR: filter,
    };
  }

  private filterAuthor(name: string): ThreadFilter {
    return {
      subject: {
        user_login: {
          equals: name,
        },
      },
    };
  }

  private filterStates(states: string[]): ThreadFilter {
    return {
      subject: {
        state: {
          in: states,
        },
      },
    };
  }

  private filterTypes(types: string[]): ThreadFilter {
    return {
      OR: types.map((type) => ({
        subject_type: kTypeMap[type] || type,
      })),
    };
  }

  private filterLabels(labels: string[]): ThreadFilter {
    return {
      OR: labels.map((label) => ({
        subject: {
          labels: { contains: `|${label}|` },
        },
      })),
    };
  }

  private filterReasons(reasons: string[]): ThreadFilter {
    if (reasons.length === 1 && reasons[0] === "subscribed") {
      return {
        reasons: `|subscribed|`,
      };
    }
    return {
      OR: reasons.map((reason) => ({
        reasons: { contains: `|${reason}|` },
      })),
    };
  }

  build(): ThreadFilter {
    return {
      AND: this.#filters,
      archived: this.#archived,
    };
  }
}
