/** Default settings of 2w-4c.ps1 */
export function buildArgs(input: string, output: string): string[] {
  return [
    "-i", input,
    "-c:v", "libvpx-vp9",
    "-pix_fmt", "yuv420p",
    "-crf", "20",
    "-b:v", "1000K",
    "-auto-alt-ref", "0",
    "-row-mt", "1",
    "-xerror",
    "-an",
    output,
  ];
}
