/**
 * Minimal type declarations for Node's built-in `node:sqlite` module
 * (stable in Node 22.13+ and used by server/db). The installed
 * `@types/node@20` predates this module. Delete this file when upgrading
 * `@types/node` to v22 or later, which ships complete official types.
 */
declare module "node:sqlite" {
  export type SQLInputValue = null | number | bigint | string | Uint8Array;
  export type SQLOutputValue = null | number | bigint | string | Uint8Array;
  export type SQLRow = Record<string, SQLOutputValue>;

  export interface StatementResultingChanges {
    changes: number | bigint;
    lastInsertRowid: number | bigint;
  }

  export class StatementSync {
    all(...params: SQLInputValue[]): SQLRow[];
    get(...params: SQLInputValue[]): SQLRow | undefined;
    run(...params: SQLInputValue[]): StatementResultingChanges;
  }

  export interface DatabaseSyncOptions {
    open?: boolean;
    readOnly?: boolean;
    enableForeignKeyConstraints?: boolean;
    timeout?: number;
  }

  export class DatabaseSync {
    constructor(path: string, options?: DatabaseSyncOptions);
    readonly isOpen: boolean;
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
