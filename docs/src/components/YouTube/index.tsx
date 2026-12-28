import type {ReactNode} from 'react';
import clsx from 'clsx';
import styles from './styles.module.css';

type Props = {
  /** The video ID, from youtube.com/watch?v=<id> or youtube.com/shorts/<id>. */
  id: string;
  /** Read out by screen readers, so describe the video. */
  title: string;
  /** A portrait (9:16) Short. */
  short?: boolean;
};

export default function YouTube({id, title, short = false}: Props): ReactNode {
  return (
    <div className={clsx(styles.video, short && styles.short)}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}`}
        title={title}
        loading="lazy"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}
