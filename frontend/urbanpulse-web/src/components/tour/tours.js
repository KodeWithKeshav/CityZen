// Guided tours started by the assistant. Each step highlights the element
// marked with data-tour="<target>" and is narrated aloud.
//  - wait: the target lives on a later screen; the guide waits (showing a
//    small hint) until the citizen gets there.
//  - advanceWhen: move to the next step automatically once this other
//    target appears (i.e. the citizen did the action).
// Text lives in the chatbot i18n namespace under tour.<tourId>.<stepId>.
export const TOURS = {
  report_issue: {
    route: '/citizen/submit',
    routes: ['/citizen/submit'],
    steps: [
      { id: 'intro', target: 'submit-progress' },
      { id: 'photo', target: 'submit-photo', advanceWhen: 'submit-suggestion' },
      { id: 'suggestion', target: 'submit-suggestion', wait: true },
      { id: 'continue', target: 'submit-continue', advanceWhen: 'submit-mic' },
      { id: 'voice', target: 'submit-mic', wait: true, advanceWhen: 'submit-description' },
      { id: 'review', target: 'submit-description', wait: true, advanceWhen: 'submit-map' },
      { id: 'location', target: 'submit-map', wait: true },
      { id: 'send', target: 'submit-send', wait: true },
      { id: 'done', target: null },
    ],
  },
  nearby_issues: {
    route: '/citizen/map',
    routes: ['/citizen/map', '/citizen/complaint/'],
    steps: [
      { id: 'modes', target: 'map-modes' },
      { id: 'filters', target: 'map-filters' },
      { id: 'map', target: 'map-area', advanceWhen: 'map-details' },
      { id: 'details', target: 'map-details', wait: true, advanceWhen: 'complaint-detail' },
      { id: 'detail', target: 'complaint-detail', wait: true },
      { id: 'done', target: null },
    ],
  },
}
