// Two Skeleton lines under a list's loading words, so loading has the shape of rows to come and an empty list has not.
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './loading.module.css'

export function LoadingLines({ className }: { readonly className?: string | undefined }) {
  return (
    <div className={className} aria-hidden="true">
      <div className={styles.ghosts}>
        <Skeleton width="70%" />
        <Skeleton width="45%" />
      </div>
    </div>
  )
}
