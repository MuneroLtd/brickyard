# Manual screen reader test script

A person does these tests. No result is filled in by a script or an agent.

The steps come from each component's keys and accessibility notes. If a step is wrong, correct it here.

## Before you start

1. Open `https://brickyard.munero.co.uk/catalogue/?filter=<Name>`. It shows one component. Write down the version in the
   page's header and today's date.
2. Test with the screen reader's default settings. Write down its version, the browser's and the system's.
3. Turn the sound on and the screen away for the first pass. Look only when a step fails.
4. For each step write one of: **Pass**, **Fail**, **Could not do**, **Not tested**. For a fail, write the words you heard.
   Never write what you expected to hear.

| Set | Screen reader | Browser | Start and stop | Move by item | Press |
|---|---|---|---|---|---|
| A | NVDA | Firefox | Ctrl+Alt+N, Insert+Q | Down | Enter or Space |
| B | NVDA | Chrome | the same | Down | Enter or Space |
| C | VoiceOver, macOS | Safari | Cmd+F5 | Ctrl+Option+Right | Ctrl+Option+Space |
| D | VoiceOver, iOS | Safari | Settings, Accessibility | swipe right | double tap |
| E | TalkBack, Android | Chrome | Settings, Accessibility | swipe right | double tap |

NVDA has two modes. In browse mode the arrow keys read the page; in focus mode they go to the control. It changes mode by
itself on most controls, with a sound. Insert+Space changes it by hand. Write down each place where you had to do that.

On sets D and E skip the steps marked **[keys]**, unless a keyboard is connected.

There is no set for JAWS.

## Every component

| Step | Do | It should |
|---|---|---|
| G1 | Reach the component by moving item by item | say its name and what kind of control it is |
| G2 | Leave it the same way | not trap you, and not repeat its contents |
| G3 | **[keys]** Tab through it, then Shift+Tab back | stop at the same places in the opposite order |
| G4 | Make each change it offers | say the result once, without your moving to look for it |

## Order

The riskiest first: many keys, focus that moves by script, or messages that must be heard without focus. Do them in this
order. If time is short, stop at a line: what is above it is still a useful result.

### 1. DateTimeField

| Step | Do | It should |
|---|---|---|
| 1.1 | Move to the first box | say the label, the part (day, month, year, hour, minute) and that it is empty or its value |
| 1.2 | **[keys]** Type 14, 03, 2027, 09, 30 | say each part as it changes and move on by itself |
| 1.3 | Find the time zone | say it as part of the field, or in reach of it |
| 1.4 | Press Open the calendar | say that a dialog opened, and the month |
| 1.5 | Move by day, then by month | say the whole date each time, and say when a day cannot be chosen |
| 1.6 | Choose a day | close the calendar, return to its button, and the box has the new date |
| 1.7 | On D and E: set the date without a keyboard | be possible, by the calendar or by swiping a part up and down |

### 2. Combobox

| Step | Do | It should |
|---|---|---|
| 2.1 | Move to Assignee | say its label and that it is a combo box |
| 2.2 | Type two letters | say how many options there are |
| 2.3 | Move through the options | say each option, and its second line where it has one |
| 2.4 | Choose one | say the choice; the list is gone |
| 2.5 | Type letters that match nothing | say that nothing was found |
| 2.6 | On D and E: open the list with Show options and choose | reach the options and choose one |

### 3. Dialog, then CommandPalette

| Step | Do | It should |
|---|---|---|
| 3.1 | Press Delete note… | say the dialog's title and its warning |
| 3.2 | Move past the last item | stay in the dialog; the page behind is not read |
| 3.3 | Close it with Keep it, then again with Escape **[keys]** | return to Delete note… |
| 3.4 | CommandPalette: press Actions and type a letter | say how many actions match |
| 3.5 | Move to an action that cannot run | say why it cannot |
| 3.6 | Close it | return to Actions |

### 4. DataTable

| Step | Do | It should |
|---|---|---|
| 4.1 | Move into the table | say its caption, and its rows and columns |
| 4.2 | Move cell by cell | say the column's header when the column changes |
| 4.3 | Press the Customer header twice | say how the table is now sorted, each time |
| 4.4 | Tick two rows | name the row on each box, and say how many are selected |
| 4.5 | Tick Select all rows shown | say the new count |
| 4.6 | On D and E, or in a narrow window | say each value with its column's name |

### 5. ActionReview

| Step | Do | It should |
|---|---|---|
| 5.1 | Read the first review from the top | say the action, its target, each effect, and whether it can be undone |
| 5.2 | Go straight to Approve by its button | say what would be approved, not only "Approve" |
| 5.3 | Press Reject | say that it was rejected; focus stays in the review |

### 6. Form

| Step | Do | It should |
|---|---|---|
| 6.1 | Press Save note with the boxes empty | move to a summary and say how many problems there are |
| 6.2 | Follow the first problem | go to that box and say its error |
| 6.3 | Put it right and save | say that it was saved |

### 7. Toast

| Step | Do | It should |
|---|---|---|
| 7.1 | Press Export March | say the message, and leave you on the button |
| 7.2 | Press Fail the sync | say the failure at once |
| 7.3 | Go to the messages (F6 **[keys]**, or move there) and close one | say where you are; not send you to the top of the page |
| 7.4 | Wait two minutes | leave every message in place |

### 8. Tree, then JsonView

| Step | Do | It should |
|---|---|---|
| 8.1 | Move into Project files | say the row, its level, and open or closed |
| 8.2 | Open a branch and move into it | say that it opened; say the new level |
| 8.3 | Under Move to, choose a row | say that it is selected |
| 8.4 | JsonView: open and close an entry | say its name, how much it holds, and the change |

### 9. TagInput

| Step | Do | It should |
|---|---|---|
| 9.1 | Type a value and add it | say that it was added |
| 9.2 | Add a value it refuses | say why; the words stay in the box |
| 9.3 | Remove a tag | say which one was removed, and leave you on the next |

### 10. Menu, then Select

| Step | Do | It should |
|---|---|---|
| 10.1 | Open Note actions | say that a menu opened, and the first item |
| 10.2 | Move to an item that cannot act | say why it cannot |
| 10.3 | Close it | return to the button |
| 10.4 | Select: open the list and choose | say the choice when the list closes |

### 11. ScheduleField

| Step | Do | It should |
|---|---|---|
| 11.1 | Move through the first field | say the group's name once and each box's label |
| 11.2 | Tick another day | say the new schedule as a sentence, once |
| 11.3 | Read the next runs | say each date, time and zone |

### 12. WidgetGrid

| Step | Do | It should |
|---|---|---|
| 12.1 | Open Arrange Open tasks and move the widget | say its name and its new place |
| 12.2 | Press Remove Open tasks, then Undo | say each change; keep you near where you were |

### 13. LogView, FileField, InlineEdit

| Step | Do | It should |
|---|---|---|
| 13.1 | LogView: press Write 50 lines | not read every line |
| 13.2 | LogView: search for a word | say how many lines match |
| 13.3 | FileField: choose a file it does not take | name the file and say why |
| 13.4 | InlineEdit: press Edit Project name, change it, save | go to the box, then back to Edit, and say that it was saved |

## Record

Write each result in [manual-results.csv](manual-results.csv), one row for each component, step and set. A step with no
row is not tested.

- Component is its name as the catalogue has it. Steps G1 to G4 are done once for each component.
- Date is written as 2027-01-31.
- Words heard is what you heard, or what went wrong. A fail needs it.
- Test a released version. A result from one is shown until a later release changes the component.

`npm run accessibility:check` reads the file and names any row it cannot use. So does the site's build.

The [accessibility page](https://brickyard.munero.co.uk/accessibility/) shows the results. It does not show the tester's
name.
