import { Effect } from 'effect'
import { Mount } from 'foldkit'
import { type Html, type HtmlBuilder } from 'foldkit/html'

import { Shared } from '../component'
import { Message } from '../message'

const HEADER_HEIGHT_PROPERTY = '--site-header-height'

export const SyncSiteHeaderHeight = Mount.define('SyncSiteHeaderHeight', {
  messages: [Message.CompletedSyncSiteHeaderHeight],
  execute: ({ element }) =>
    Effect.gen(function* () {
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const { ownerDocument } = element
          const { style } = ownerDocument.documentElement
          const syncHeight = () => {
            if (element.isConnected) {
              style.setProperty(
                HEADER_HEIGHT_PROPERTY,
                `${element.getBoundingClientRect().height}px`,
              )
            }
          }
          const observer = new ResizeObserver(syncHeight)

          syncHeight()
          observer.observe(element, { box: 'border-box' })

          return () => {
            observer.disconnect()
            const currentHeader = ownerDocument.getElementById(element.id)
            if (currentHeader === null || currentHeader === element) {
              style.removeProperty(HEADER_HEIGHT_PROPERTY)
            }
          }
        }),
        cleanup => Effect.sync(cleanup),
      )

      return Message.CompletedSyncSiteHeaderHeight()
    }),
})

export const siteHeader = (navigation: Html, h: HtmlBuilder<Message>): Html =>
  h.header(
    [
      h.Id('site-header'),
      h.Class(
        'sticky top-0 z-50 shrink-0 pt-[env(safe-area-inset-top,0px)] bg-cream/80 dark:bg-gray-900/80 backdrop-blur-sm',
      ),
      h.OnMount(SyncSiteHeaderHeight()),
    ],
    [Shared.projectStatusBanner, navigation],
  )
