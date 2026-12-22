----------------------------- MODULE DataStore -----------------------------
(* Todo's tasks as files in the app's folder, changed by two windows.        *)
(*                                                                           *)
(* Covers packages/shared/src/dataStore.ts (createDataStore: load, save,     *)
(* readRepaired, change) and Todo's side of it, todoFiles.ts (load, oneEach, *)
(* serialize) and todoOps.ts (createTodo, updateTodo, deleteTodo,            *)
(* deleteList, todosIn).                                                     *)
(*                                                                           *)
(* One action is the code between two awaits: one answer of the desktop's    *)
(* file service and all the window does with it. The service runs one write  *)
(* or removal at a time per folder, and compares the version with the file   *)
(* in the same turn. A version is a hash of the text, so the model compares  *)
(* the contents.                                                             *)
(*                                                                           *)
(* Bookmarks keeps one file, so of all this only `change` and the ids apply. *)
EXTENDS Naturals, Sequences, FiniteSets, TLC

CONSTANTS
  Lists,       \* the lists there are at the start, by position: OneList or TwoLists
  Starts,      \* the places the task can be in at the start
  Leftover,    \* TRUE: a move that was stopped earlier left the task in two files
  Does1,       \* the kinds of change the first window makes
  Does2,       \* the kinds of change the second window makes
  Changes,     \* how many changes each window makes
  Stops,       \* how often a window is closed in the middle of its work
  Fails,       \* how often the network fails under a change
  Stamp0,      \* updatedAt of the task at the start
  Ticks,       \* TRUE: every change is stamped later than the one before. FALSE: all in one second
  \* The code today is FALSE for the next two.
  SameId,      \* oneEach takes two copies with one id for one task, whatever their text
  NewFileFirst, \* save writes the file that receives a task before the one that loses it, as it did while a move was two
  \* The code today is TRUE for the next three.
  OwnIds,      \* an id is drawn once per change and never used again (newId), not the highest one plus one
  OneWrite,    \* a task stays in its file and says which list it is on, so a move is one write
  PutBack       \* change shows what the files hold after a change that failed

OneList == <<"work">>
TwoLists == <<"work", "home">>

Windows == {1, 2}
Does == <<Does1, Does2>>
Attempts == 3
Unfiled == "unfiled"
ListSet == {Lists[i] : i \in 1..Len(Lists)}
Order == Append(Lists, Unfiled)          \* the order load reads the files in, and serialize lists them in
Paths == ListSet \cup {Unfiled}
Nothing == [nothing |-> TRUE]
NoFile == [there |-> FALSE, gone |-> FALSE, tasks |-> {}]

VARIABLES
  files,    \* path -> what the folder holds
  pc,       \* window -> "idle" | "list" | "lists" | "unfiled" | "repair" | "save"
  loaded,   \* window -> `loaded`: the files as this window last read or wrote them
  got,      \* window -> the files a load has read so far
  after,    \* window -> the files as this save leaves them, so far
  queue,    \* window -> the writes and removals of this save that are still to come
  shown,    \* window -> `shown`: the tasks and lists on the screen
  op,       \* window -> the change under way
  tries,    \* window -> attempts used
  why,      \* window -> what follows this load: "refresh" | "again" | "failed"
  told,     \* window -> what became of its last change: "" (none yet) | "saved" | "closed"
            \*           | "not saved" (the error change throws, which useChange turns into a notice)
  left,     \* window -> changes it still makes
  now, made, stops, fails,
  wanted,   \* the tasks that exist, minus those the person asked to delete
  asked,    \* what every change so far was meant to leave behind
  saved     \* the same, for the changes a window was told are saved
vars == <<files, pc, loaded, got, after, queue, shown, op, tries, why, told, left,
          now, made, stops, fails, wanted, asked, saved>>

Max(set) == IF set = {} THEN 0 ELSE CHOOSE x \in set : \A y \in set : y <= x
Min(set) == CHOOSE x \in set : \A y \in set : x <= y

-----------------------------------------------------------------------------
(* oneEach. `uid` is the task itself, which the code tells by createdAt. *)
Copy(t, path) == [id |-> t.id, uid |-> t.uid, text |-> t.text, done |-> t.done, stamp |-> t.stamp,
                  place |-> t.place, home |-> path]
Same(a, b) == IF SameId THEN TRUE ELSE a.uid = b.uid /\ a.text = b.text

RECURSIVE Fold(_, _, _)
Fold(todo, i, acc) ==
  IF i > Len(Order) THEN acc
  ELSE LET mine == {t \in todo : t.home = Order[i]}
       IN IF mine = {} THEN Fold(todo, i + 1, acc)
          ELSE LET t == CHOOSE x \in mine : x.id = Min({y.id : y \in mine})
                   held == {h \in acc.out : h.id = t.id}
                   h == CHOOSE x \in held : TRUE
               IN Fold(todo \ {t}, i,
                    IF held = {} THEN [acc EXCEPT !.out = @ \cup {t}]
                    ELSE IF Same(h, t)
                      THEN [acc EXCEPT !.out = IF t.stamp > h.stamp THEN (@ \ {h}) \cup {t} ELSE @, !.dropped = TRUE]
                      ELSE [acc EXCEPT !.out = @ \cup {[t EXCEPT !.id = acc.fresh]}, !.fresh = @ + 1,
                                       !.renumbered = TRUE])

Read(c) == LET all == UNION {{Copy(t, p) : t \in c[p].tasks} : p \in Paths}
           IN Fold(all, 1, [out |-> {}, fresh |-> Max({t.id : t \in all}) + 1, renumbered |-> FALSE, dropped |-> FALSE])

(* todoFiles.load, the part after the last read. `repaired` means that a task got a new id, and with OneWrite also *)
(* that a second copy was left out.                                                                                 *)
StateOf(c) == [tasks |-> Read(c).out, lists |-> {l \in ListSet : c[l].there /\ ~c[l].gone}]
Repaired(c) == Read(c).renumbered \/ (OneWrite /\ Read(c).dropped)

(* todosIn, where a task is shown: one whose list is gone is unfiled. *)
PlaceOf(t, s) == IF t.place \in s.lists THEN t.place ELSE Unfiled

(* todoFiles.serialize: with OneWrite a task goes to the file it is in, and a deleted list whose file still holds *)
(* tasks keeps the file, marked `gone` (`deleted` in the code). Without it a task goes to its list's file.          *)
Bare(t) == [id |-> t.id, uid |-> t.uid, text |-> t.text, done |-> t.done, stamp |-> t.stamp, place |-> t.place]
FileOf(t) == IF OneWrite THEN t.home ELSE t.place
Holds(s, p) ==
  IF p = Unfiled \/ p \in s.lists \/ (OneWrite /\ \E t \in s.tasks : t.home = p)
  THEN [there |-> TRUE, gone |-> p # Unfiled /\ p \notin s.lists,
        tasks |-> {Bare(t) : t \in {x \in s.tasks : FileOf(x) = p}}]
  ELSE NoFile

(* save: which files are written, in which order, and which are removed at the end. *)
Gains(p, c, s) == \E t \in Holds(s, p).tasks : \A b \in c[p].tasks : b.id # t.id
RECURSIVE Pick(_, _)
Pick(i, set) == IF i > Len(Order) THEN <<>>
                ELSE (IF Order[i] \in set THEN <<Order[i]>> ELSE <<>>) \o Pick(i + 1, set)
Plan(c, s) ==
  LET changed == {p \in Paths : Holds(s, p).there /\ Holds(s, p) # c[p]}
      first == {p \in changed : Gains(p, c, s)}
      gone == {p \in Paths : c[p].there /\ ~Holds(s, p).there}
      order == IF NewFileFirst THEN Pick(1, first) \o Pick(1, changed \ first)
                               ELSE Pick(1, changed \ first) \o Pick(1, first)
      paths == order \o Pick(1, gone)
  IN [i \in 1..Len(paths) |-> [path |-> paths[i], file |-> Holds(s, paths[i])]]

-----------------------------------------------------------------------------
(* todoOps. An op that throws leaves ok FALSE. *)
Refused == [ok |-> FALSE]
Apply(s, o, stamp) ==
  LET mine == {t \in s.tasks : t.id = o.id}
      t == CHOOSE x \in mine : TRUE
      in(new) == [new EXCEPT !.home = FileOf(new)]
      with(new) == [ok |-> TRUE, state |-> [s EXCEPT !.tasks = (@ \ {t}) \cup {in(new)}]]
  IN CASE o.kind = "add" ->                                             \* createTodo
            IF OwnIds /\ mine # {} THEN [ok |-> TRUE, state |-> s]
            ELSE IF o.to # Unfiled /\ o.to \notin s.lists THEN Refused
            ELSE LET id == IF OwnIds THEN o.id ELSE Max({x.id : x \in s.tasks}) + 1
                 IN [ok |-> TRUE, state |-> [s EXCEPT !.tasks = @ \cup
                      {[id |-> id, uid |-> o.uid, text |-> "new", done |-> FALSE, stamp |-> stamp,
                        place |-> o.to, home |-> o.to]}]]
       [] o.kind = "delete list" ->                                     \* deleteList
            IF o.to \notin s.lists THEN Refused
            ELSE [ok |-> TRUE, state |->
                   [lists |-> s.lists \ {o.to},
                    tasks |-> IF OneWrite THEN s.tasks
                              ELSE {IF x.place = o.to THEN in([x EXCEPT !.place = Unfiled, !.stamp = stamp]) ELSE x :
                                      x \in s.tasks}]]
       [] mine = {} -> Refused                                          \* "Todo <id> not found"
       [] o.kind = "delete" -> [ok |-> TRUE, state |-> [s EXCEPT !.tasks = @ \ {t}]]
       [] o.kind = "rename" -> with([t EXCEPT !.text = o.text, !.stamp = stamp])
       [] o.kind = "tick" -> with([t EXCEPT !.done = TRUE, !.stamp = stamp])
       [] o.kind = "move" ->                                            \* updateTodo with a listId
            IF o.to # Unfiled /\ o.to \notin s.lists THEN Refused
            ELSE with([t EXCEPT !.place = o.to, !.stamp = stamp])
       [] o.kind = "rename and move" ->
            IF o.to # Unfiled /\ o.to \notin s.lists THEN Refused
            ELSE with([t EXCEPT !.place = o.to, !.text = o.text, !.stamp = stamp])

Stamp == IF Ticks THEN now + 1 ELSE now
Text(w) == IF w = 1 THEN "one" ELSE "two"

(* The changes a person can ask for, on what this window shows. `uid` is the task they mean. *)
Asked(w) ==
  LET s == shown[w]
      places == s.lists \cup {Unfiled}
      on(kind, t, to) == [kind |-> kind, id |-> t.id, uid |-> t.uid, to |-> to, text |-> Text(w)]
  IN {on(k, t, "") : k \in Does[w] \cap {"rename", "tick", "delete"}, t \in s.tasks}
     \cup UNION {{on(k, t, p) : p \in places \ {PlaceOf(t, s)}} : k \in Does[w] \cap {"move", "rename and move"}, t \in s.tasks}
     \cup {[kind |-> "add", id |-> 100 + made + 1, uid |-> made + 1, to |-> p, text |-> "new"] :
             p \in IF "add" \in Does[w] THEN places ELSE {}}
     \cup {[kind |-> "delete list", id |-> 0, uid |-> 0, to |-> l, text |-> ""] :
             l \in IF "delete list" \in Does[w] THEN s.lists ELSE {}}

(* What a change leaves behind, for the rules. *)
Facts(o) == CASE o.kind = "add" -> {[uid |-> o.uid, field |-> "place", value |-> o.to]}
              [] o.kind = "move" -> {[uid |-> o.uid, field |-> "place", value |-> o.to]}
              [] o.kind = "rename" -> {[uid |-> o.uid, field |-> "text", value |-> o.text]}
              [] o.kind = "rename and move" -> {[uid |-> o.uid, field |-> "text", value |-> o.text],
                                                [uid |-> o.uid, field |-> "place", value |-> o.to]}
              [] o.kind = "tick" -> {[uid |-> o.uid, field |-> "done", value |-> "yes"]}
              [] o.kind = "delete" -> {[uid |-> o.uid, field |-> "gone", value |-> "yes"]}
              [] o.kind = "delete list" -> {}

-----------------------------------------------------------------------------
Task0(p, stamp) == [id |-> 1, uid |-> 1, text |-> "old", done |-> FALSE, stamp |-> stamp, place |-> p]
Folder(p) == [q \in Paths |-> [there |-> TRUE, gone |-> FALSE, tasks |-> IF q = p THEN {Task0(p, Stamp0)} ELSE {}]]

Init ==
  /\ \E p \in Starts :
       \/ ~Leftover /\ files = Folder(p)
       \/ Leftover /\ \E q \in Paths \ {p} :
            files = [Folder(p) EXCEPT ![q].tasks = {Task0(q, Stamp0 + 1)}]
  /\ pc = [w \in Windows |-> "idle"]
  \* Both windows are open and have read the folder. With a leftover from an earlier day they open now.
  /\ loaded = [w \in Windows |-> IF Leftover THEN Nothing ELSE files]
  /\ got = [w \in Windows |-> Nothing]
  /\ after = [w \in Windows |-> Nothing]
  /\ queue = [w \in Windows |-> <<>>]
  /\ shown = [w \in Windows |-> IF Leftover THEN [tasks |-> {}, lists |-> {}] ELSE StateOf(files)]
  /\ op = [w \in Windows |-> Nothing]
  /\ tries = [w \in Windows |-> 0]
  /\ why = [w \in Windows |-> ""]
  /\ told = [w \in Windows |-> ""]
  /\ left = [w \in Windows |-> Changes]
  /\ now = 1 /\ made = 1 /\ stops = 0 /\ fails = 0
  /\ wanted = {1}
  /\ asked = {}
  /\ saved = {}

(* `change` tries its op on the state it has: show(next), then the first request of save goes out.   *)
(* `base` is what this window has read. An op that throws, or a change of nothing, ends here.          *)
Attempt(w, o, base, n) ==
  LET result == Apply(StateOf(base), o, Stamp) IN
  /\ now' = Stamp
  /\ IF ~result.ok
     THEN /\ pc' = [pc EXCEPT ![w] = "idle"] /\ op' = [op EXCEPT ![w] = Nothing]
          /\ told' = [told EXCEPT ![w] = "not saved"] /\ shown' = [shown EXCEPT ![w] = StateOf(base)]
          /\ queue' = [queue EXCEPT ![w] = <<>>] /\ after' = [after EXCEPT ![w] = Nothing]
          /\ tries' = [tries EXCEPT ![w] = 0] /\ UNCHANGED saved
     ELSE LET plan == Plan(base, result.state) IN
          /\ shown' = [shown EXCEPT ![w] = result.state]
          /\ queue' = [queue EXCEPT ![w] = plan]
          /\ IF plan = <<>>
             THEN /\ pc' = [pc EXCEPT ![w] = "idle"] /\ op' = [op EXCEPT ![w] = Nothing]
                  /\ told' = [told EXCEPT ![w] = "saved"] /\ saved' = saved \cup Facts(o)
                  /\ after' = [after EXCEPT ![w] = Nothing] /\ tries' = [tries EXCEPT ![w] = 0]
             ELSE /\ pc' = [pc EXCEPT ![w] = "save"] /\ op' = [op EXCEPT ![w] = o]
                  /\ after' = [after EXCEPT ![w] = base] /\ tries' = [tries EXCEPT ![w] = n]
                  /\ UNCHANGED <<told, saved>>

(* createDataStore.change: the person makes a change, and it starts from what the window last read. *)
Change(w) ==
  /\ pc[w] = "idle" /\ loaded[w] # Nothing /\ left[w] > 0
  /\ \E o \in Asked(w) :
       /\ Attempt(w, o, loaded[w], 1)
       /\ made' = IF o.kind = "add" THEN made + 1 ELSE made
       /\ wanted' = IF o.kind = "delete" THEN wanted \ {o.uid} ELSE wanted
       /\ asked' = asked \cup Facts(o)
  /\ left' = [left EXCEPT ![w] = @ - 1]
  /\ UNCHANGED <<files, loaded, got, why, stops, fails>>

(* refresh: the window opens, or the minute is over. load asks for the names of the list files. *)
Refresh(w) ==
  /\ pc[w] = "idle"
  /\ pc' = [pc EXCEPT ![w] = "list"] /\ why' = [why EXCEPT ![w] = "refresh"]
  /\ UNCHANGED <<files, loaded, got, after, queue, shown, op, tries, told, left,
                 now, made, stops, fails, wanted, asked, saved>>

ListFiles(w) ==
  /\ pc[w] = "list"
  /\ LET names == {l \in ListSet : files[l].there} IN
       /\ got' = [got EXCEPT ![w] = [p \in Paths |-> IF p \in names THEN [unread |-> TRUE] ELSE NoFile]]
       /\ pc' = [pc EXCEPT ![w] = IF names = {} THEN "unfiled" ELSE "lists"]
  /\ UNCHANGED <<files, loaded, after, queue, shown, op, tries, why, told, left,
                 now, made, stops, fails, wanted, asked, saved>>

(* The list files are read side by side: each answer comes on its own. *)
ReadList(w) ==
  /\ pc[w] = "lists"
  /\ \E l \in ListSet :
       /\ got[w][l] = [unread |-> TRUE]
       /\ got' = [got EXCEPT ![w][l] = files[l]]
       /\ pc' = [pc EXCEPT ![w] = IF \E o \in ListSet \ {l} : got[w][o] = [unread |-> TRUE] THEN "lists" ELSE "unfiled"]
  /\ UNCHANGED <<files, loaded, after, queue, shown, op, tries, why, told, left,
                 now, made, stops, fails, wanted, asked, saved>>

(* What the window does when a load has ended with these files in hand. *)
Continue(w, c) ==
  /\ loaded' = [loaded EXCEPT ![w] = c]
  /\ got' = [got EXCEPT ![w] = Nothing]
  /\ why' = [why EXCEPT ![w] = ""]
  /\ IF why[w] = "again" THEN Attempt(w, op[w], c, tries[w] + 1)
     ELSE /\ pc' = [pc EXCEPT ![w] = "idle"]
          /\ shown' = [shown EXCEPT ![w] = IF why[w] = "failed" /\ ~PutBack THEN @ ELSE StateOf(c)]
          /\ told' = [told EXCEPT ![w] = IF why[w] = "failed" THEN "not saved" ELSE @]
          /\ op' = [op EXCEPT ![w] = Nothing] /\ tries' = [tries EXCEPT ![w] = 0]
          /\ queue' = [queue EXCEPT ![w] = <<>>] /\ after' = [after EXCEPT ![w] = Nothing]
          /\ UNCHANGED <<now, saved>>

(* unfiled.json comes last. A renumbered task is written back before anything else. *)
ReadUnfiled(w) ==
  /\ pc[w] = "unfiled"
  /\ LET c == [got[w] EXCEPT ![Unfiled] = files[Unfiled]] IN
       IF Repaired(c)
       THEN /\ got' = [got EXCEPT ![w] = c]
            /\ after' = [after EXCEPT ![w] = c]
            /\ queue' = [queue EXCEPT ![w] = Plan(c, StateOf(c))]
            /\ pc' = [pc EXCEPT ![w] = "repair"]
            /\ UNCHANGED <<loaded, shown, op, tries, why, told, now, saved>>
       ELSE Continue(w, c)
  /\ UNCHANGED <<files, left, made, stops, fails, wanted, asked>>

Landed(w) == files' = [files EXCEPT ![Head(queue[w]).path] = Head(queue[w]).file]
(* A write names the version it read. Removing a file that is gone already is no error. *)
Fits(w, base) == \/ files[Head(queue[w]).path] = base[Head(queue[w]).path]
                 \/ ~Head(queue[w]).file.there /\ ~files[Head(queue[w]).path].there

(* One write or removal of the save in readRepaired. When it is refused, load reads again, so a change never starts  *)
(* from a task that is in two files. The code gives up after the third, and goes on with what it read. No config     *)
(* gets there: the other window would have to write three times. Without OneWrite load went on at once.              *)
Repair(w) ==
  /\ pc[w] = "repair"
  /\ LET step == Head(queue[w])
         next == [after[w] EXCEPT ![step.path] = step.file] IN
       IF ~Fits(w, got[w])
       THEN /\ UNCHANGED files
            /\ IF ~OneWrite THEN Continue(w, got[w])
               ELSE /\ pc' = [pc EXCEPT ![w] = "list"] /\ got' = [got EXCEPT ![w] = Nothing]
                    /\ after' = [after EXCEPT ![w] = Nothing] /\ queue' = [queue EXCEPT ![w] = <<>>]
                    /\ UNCHANGED <<loaded, shown, op, tries, why, told, now, saved>>
       ELSE /\ Landed(w)
            /\ IF Len(queue[w]) = 1 THEN Continue(w, next)
               ELSE /\ after' = [after EXCEPT ![w] = next] /\ queue' = [queue EXCEPT ![w] = Tail(@)]
                    /\ UNCHANGED <<pc, loaded, got, shown, op, tries, why, told, now, saved>>
  /\ UNCHANGED <<left, made, stops, fails, wanted, asked>>

Born(o) == IF o.kind = "add" THEN {o.uid} ELSE {}

(* One write or removal of the save in `change`. *)
Save(w) ==
  /\ pc[w] = "save" /\ Fits(w, loaded[w])
  /\ LET step == Head(queue[w])
         next == [after[w] EXCEPT ![step.path] = step.file] IN
       /\ Landed(w)
       /\ wanted' = wanted \cup Born(op[w])
       /\ IF Len(queue[w]) = 1
          THEN /\ loaded' = [loaded EXCEPT ![w] = next]
               /\ pc' = [pc EXCEPT ![w] = "idle"] /\ op' = [op EXCEPT ![w] = Nothing]
               /\ told' = [told EXCEPT ![w] = "saved"] /\ saved' = saved \cup Facts(op[w])
               /\ queue' = [queue EXCEPT ![w] = <<>>] /\ after' = [after EXCEPT ![w] = Nothing]
               /\ tries' = [tries EXCEPT ![w] = 0]
          ELSE /\ after' = [after EXCEPT ![w] = next] /\ queue' = [queue EXCEPT ![w] = Tail(@)]
               /\ UNCHANGED <<loaded, pc, op, told, saved, tries>>
  /\ UNCHANGED <<got, shown, why, left, now, made, stops, fails, asked>>

(* FileConflictError: load, then the same op again on what is there now. The third one gives up. *)
SaveRefused(w) ==
  /\ pc[w] = "save" /\ ~Fits(w, loaded[w])
  /\ pc' = [pc EXCEPT ![w] = "list"]
  /\ why' = [why EXCEPT ![w] = IF tries[w] >= Attempts THEN "failed" ELSE "again"]
  /\ UNCHANGED <<files, loaded, got, after, queue, shown, op, tries, told, left,
                 now, made, stops, fails, wanted, asked, saved>>

(* The network fails under a write, before it arrived or after. The load that follows works, or fails too. *)
SaveLost(w) ==
  /\ pc[w] = "save" /\ fails < Fails
  /\ fails' = fails + 1
  /\ \/ UNCHANGED <<files, wanted>>
     \/ Fits(w, loaded[w]) /\ Landed(w) /\ wanted' = wanted \cup Born(op[w])
  /\ \/ /\ pc' = [pc EXCEPT ![w] = "list"] /\ why' = [why EXCEPT ![w] = "failed"]
        /\ UNCHANGED <<shown, told, op, queue, after, tries>>
     \/ /\ pc' = [pc EXCEPT ![w] = "idle"] /\ told' = [told EXCEPT ![w] = "not saved"]
        /\ shown' = [shown EXCEPT ![w] = IF PutBack THEN StateOf(loaded[w]) ELSE @]
        /\ op' = [op EXCEPT ![w] = Nothing] /\ queue' = [queue EXCEPT ![w] = <<>>]
        /\ after' = [after EXCEPT ![w] = Nothing] /\ tries' = [tries EXCEPT ![w] = 0]
        /\ UNCHANGED why
  /\ UNCHANGED <<loaded, got, left, now, made, stops, asked, saved>>

(* A read of the load after a failed save fails too: change gives up, with what it had read before. *)
LoadLost(w) ==
  /\ pc[w] \in {"list", "lists", "unfiled"} /\ why[w] \in {"again", "failed"} /\ fails < Fails
  /\ fails' = fails + 1
  /\ pc' = [pc EXCEPT ![w] = "idle"] /\ told' = [told EXCEPT ![w] = "not saved"]
  /\ shown' = [shown EXCEPT ![w] = IF PutBack THEN StateOf(loaded[w]) ELSE @]
  /\ op' = [op EXCEPT ![w] = Nothing] /\ queue' = [queue EXCEPT ![w] = <<>>]
  /\ after' = [after EXCEPT ![w] = Nothing] /\ tries' = [tries EXCEPT ![w] = 0]
  /\ got' = [got EXCEPT ![w] = Nothing] /\ why' = [why EXCEPT ![w] = ""]
  /\ UNCHANGED <<files, loaded, left, now, made, stops, wanted, asked, saved>>

(* The tab is closed in the middle of its work, and opened again: it has read nothing. *)
Close(w) ==
  /\ pc[w] # "idle" /\ stops < Stops
  /\ stops' = stops + 1
  /\ pc' = [pc EXCEPT ![w] = "idle"] /\ loaded' = [loaded EXCEPT ![w] = Nothing] /\ got' = [got EXCEPT ![w] = Nothing]
  /\ after' = [after EXCEPT ![w] = Nothing] /\ queue' = [queue EXCEPT ![w] = <<>>]
  /\ shown' = [shown EXCEPT ![w] = [tasks |-> {}, lists |-> {}]]
  /\ op' = [op EXCEPT ![w] = Nothing] /\ tries' = [tries EXCEPT ![w] = 0]
  /\ why' = [why EXCEPT ![w] = ""] /\ told' = [told EXCEPT ![w] = "closed"]
  /\ UNCHANGED <<files, left, now, made, fails, wanted, asked, saved>>

Next == \E w \in Windows :
  \/ Change(w) \/ Refresh(w) \/ ListFiles(w) \/ ReadList(w) \/ ReadUnfiled(w)
  \/ Repair(w) \/ Save(w) \/ SaveRefused(w) \/ SaveLost(w) \/ LoadLost(w) \/ Close(w)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Stored == UNION {files[p].tasks : p \in Paths}

(* 1. At any moment a task is in at least one file. *)
InAFile == \A u \in wanted : \E t \in Stored : t.uid = u

(* Both windows are at rest and have read what the folder holds. *)
BothHaveRead == \A w \in Windows : pc[w] = "idle" /\ loaded[w] = files
Here(u) == {t \in StateOf(files).tasks : t.uid = u}

(* 2. Once both windows have read again, each task is there exactly once. *)
OnceEach == BothHaveRead => \A u \in wanted : Cardinality(Here(u)) = 1

(* 3. A change made in one window is not undone by another window that hadn't seen it. A later     *)
(*    change of the same thing may replace it, and a task whose list was deleted is unfiled.        *)
Shows(t, f) == CASE f.field = "text" -> t.text = f.value
                 [] f.field = "done" -> t.done
                 [] f.field = "place" -> PlaceOf(t, StateOf(files)) = f.value \/ f.value \notin StateOf(files).lists \cup {Unfiled}
                 [] f.field = "gone" -> FALSE
Kept(f) == IF f.field = "gone" THEN Here(f.uid) = {}
           ELSE \/ f.uid \notin wanted
                \/ \E t \in Here(f.uid) : \E g \in asked : g.uid = f.uid /\ g.field = f.field /\ Shows(t, g)
NotUndone == BothHaveRead => \A f \in saved : Kept(f)

(* 4. A change that couldn't be saved is told, and the window then shows what is stored: what it read last. *)
ToldAndShown == \A w \in Windows : pc[w] = "idle" =>
  /\ left[w] < Changes => told[w] # ""
  /\ loaded[w] # Nothing => shown[w] = StateOf(loaded[w])
=============================================================================
