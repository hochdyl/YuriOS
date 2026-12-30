import { getOpeningProgress, usePageStore } from "@/client/store/page";
import styles from "@/client/ui/molecules/breadcrumb/index.module.css";
import { PageTitle } from "@/client/ui/molecules/page-title";

export function Breadcrumb() {
	const { pages } = usePageStore();
	return (
		<div className={styles.breadcrumb}>
			{pages.map((page, i) => (
				<PageTitle
					key={page.id}
					page={page}
					first={!i}
					nextOpeningProgress={getOpeningProgress(pages[i + 1])}
				/>
			))}
		</div>
	);
}
