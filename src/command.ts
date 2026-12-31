/** "clip.mp4" -> "clip.webm" */
export function getDefaultOutputName(inputName: string): string {
  const base = inputName.replace(/\.[^.]+$/, "") || "output";
  // The command must not overwrite its own input
  return /\.webm$/i.test(inputName) ? `${base}-converted.webm` : `${base}.webm`;
}

/** Removes characters that are not allowed in file names, and adds the extension */
export function cleanOutputName(name: string): string {
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().replace(/\.webm$/i, "").trim();
  return `${base || "output"}.webm`;
}

/**
 * Writes the command for PowerShell or for a Unix shell. File names come from other people, so they
 * are always quoted in a way that prevents the shell from running anything inside them.
 */
export function formatCommand(args: string[], shell: "powershell" | "unix"): string {
  const quote = (arg: string) => {
    if (/^[\w.:=/-]+$/.test(arg)) return arg;
    // PowerShell treats typographic quotes the same as '
    const escaped = shell === "powershell" ? arg.replace(/['\u2018-\u201b]/g, "$&$&") : arg.replaceAll("'", "'\\''");
    return `'${escaped}'`;
  };
  return ["ffmpeg", ...args.map(quote)].join(" ");
}

/** A name such as "-i.mp4" would be read as an option */
export const asPath = (fileName: string) => (fileName.startsWith("-") ? `./${fileName}` : fileName);
