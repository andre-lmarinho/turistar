# Search

Provides destination, address and activity suggestions through Geoapify, plus optional place images from Wikidata.

## How it works

Search fields wait for a pause before they request suggestions. TanStack Query keeps the results in its cache.
Client hooks call `/api/places/*` route handlers. Only the server uses `GEOAPIFY_KEY`, as shown in the [configuration table](../../../CONTRIBUTING.md#configuration).

All three fields accept free text. The field requests suggestions after a 300 ms pause if the text has at least three characters.
Arrow keys highlight an item. Enter or a click selects it. Tab keeps the text and moves focus to the next field.
A click in the field opens suggestions again. Shift+Tab alone does not open them. The suggestion list does not change the form height.

| Endpoint                   | Purpose                                             |
| -------------------------- | --------------------------------------------------- |
| `/api/places/city-country` | Destinations for plan creation and map positioning. |
| `/api/places/address`      | Activity addresses.                                 |
| `/api/places/search`       | Activity/place suggestions.                         |
| `/api/places/details`      | Place details and an optional Wikidata image.       |

When a user selects a place, the draft combines the suggestion and any details the server returns.
If the details request returns an error, the draft keeps the available address and coordinates.
If the user selects another place, the hook cancels the previous request.

## Main files

| File                                                                          | Responsibility                                                                                                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [SuggestionCombobox.tsx](../../ui/components/combobox/SuggestionCombobox.tsx) | List, keyboard navigation, focus and portal ([Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)). |
| [PlaceSearchInput.tsx](components/PlaceSearchInput.tsx)                       | Free text or a selected place for destination, address and title.                                                        |
| [usePlaceSuggestions.ts](hooks/usePlaceSuggestions.ts)                        | Debounce, cache and cancellation.                                                                                        |
| [usePlaceSelection.ts](hooks/usePlaceSelection.ts)                            | Selected-place details and cancellation.                                                                                 |
| [GeoapifyService.ts](services/GeoapifyService.ts)                             | Query validation and Geoapify requests.                                                                                  |
| [WikidataService.ts](services/WikidataService.ts)                             | Optional image lookup.                                                                                                   |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Plan](../plan/README.md)
- [Feature guide](../README.md)
