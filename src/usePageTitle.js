import { useEffect } from "react";

export default function usePageTitle(page) {
  useEffect(() => {
    document.title = page ? `AL-Jameel : ${page}` : "AL-Jameel";
  }, [page]);
}
