const a4Short = 595.28;
const a4Long = 841.89;
export const scanMargin = 36;
export const scanHeader = 77;
export const scanDpi = 150;

export function scanPageLayout(landscape: boolean) {
  const width = landscape ? a4Long : a4Short;
  const height = landscape ? a4Short : a4Long;
  return {
    width, height,
    imageWidth: width - 2 * scanMargin,
    imageHeight: height - scanHeader - scanMargin,
  };
}

export const scanDestination = (pageNumber: number) => `machberet-scan-${pageNumber}`;
