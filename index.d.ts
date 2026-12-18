/**
 * Type surface for `dsh-plugin-everything`.
 *
 * The plugin ships as plain ESM (`index.js`, re-exporting `src/plugin.js`);
 * these declarations let a host or editor see the config keys without
 * resolving the source.
 */

/** Values accepted under the plugin's `config` in `cordis.patch.yml`. */
export interface EverythingPluginConfig {
  /**
   * Path to the ES executable.
   * Defaults to `%LOCALAPPDATA%\Microsoft\WindowsApps\es.exe`, resolved at load.
   */
  esPath?: string
  /** Everything instance name. Empty connects to the default instance. */
  instanceName?: string
  /** Longest wait for the Everything index to load before searching, in ms. Default `10000`. */
  ipcTimeoutMs?: number
  /** Default result cap for `everything_find`. Default `200`. */
  maxResults?: number
  /** Cap on the stdout buffer of a single ES call, in bytes. Default 32 MiB. */
  maxBufferBytes?: number
  /**
   * Path to the JSON file holding local search statistics. It keeps a rolling
   * 7-day Everything-only overview, cumulative counts by search tool and returned file type,
   * plus clipped query/path/filter detail for the 20 most recent search calls
   * (never full result paths or file content).
   * Defaults to `%DSH_HOME%\state\dsh-plugin-everything\usage.json`.
   */
  usageFile?: string
}

/** Host services this plugin requires. */
export declare const inject: readonly string[]

/** Cordis plugin id, matching the `id` used in `cordis.patch.yml`. */
export declare const name: string

/**
 * Register the `everything_find`, `everything_content`, `everything_status`
 * and `everything_usage` tools, observe search-related tool calls, and add the
 * read-only Settings usage route when the host connection service is available.
 */
export declare function apply(ctx: unknown, config?: EverythingPluginConfig): void
