// Reference corpus: one profile per CS subject that placement interviews test.
// Used two ways: as the documents TF-IDF learns IDF from, and as the subject
// centroids that notes and topics are classified against (cosine similarity).
// Subject names match the app's categories, so a mapped topic lines up with the
// placement tests and the category filters.

export interface SubjectProfile {
  subject: string;
  text: string;
}

export const SUBJECT_PROFILES: SubjectProfile[] = [
  {
    subject: 'DSA',
    text: `data structures algorithms array linked list stack queue deque heap priority queue hash table
      hashing hash map collision binary tree binary search tree bst avl tree red black tree balanced tree
      trie segment tree graph vertex edge adjacency list adjacency matrix bfs breadth first search dfs depth
      first search traversal inorder preorder postorder level order dijkstra shortest path bellman ford
      floyd warshall minimum spanning tree prim kruskal union find disjoint set topological sort cycle
      detection sorting quicksort merge sort heap sort insertion sort bubble sort binary search two pointers
      sliding window recursion backtracking dynamic programming memoization tabulation greedy divide and
      conquer time complexity space complexity big o notation logarithmic linear quadratic amortized
      kadane subarray substring palindrome anagram string matrix`,
  },
  {
    subject: 'OOP',
    text: `object oriented programming class object instance encapsulation abstraction inheritance
      polymorphism method overriding method overloading constructor destructor interface abstract class
      access modifier private public protected getter setter composition aggregation association
      single responsibility open closed liskov substitution interface segregation dependency inversion
      solid principles design patterns singleton factory abstract factory builder prototype adapter
      decorator facade proxy observer strategy command iterator template method dynamic dispatch
      virtual function static method super this keyword multiple inheritance diamond problem coupling
      cohesion java c++ uml`,
  },
  {
    subject: 'DBMS',
    text: `database management system relational model table row column tuple attribute primary key
      foreign key candidate key super key schema normalization normal form 1nf 2nf 3nf bcnf functional
      dependency partial dependency transitive dependency denormalization redundancy anomaly sql query
      select join inner join outer join group by having order by subquery index b tree clustered index
      transaction acid atomicity consistency isolation durability commit rollback concurrency control
      locking deadlock serializability isolation level dirty read phantom read stored procedure trigger
      view er diagram entity relationship nosql mongodb sharding replication`,
  },
  {
    subject: 'Operating Systems',
    text: `operating system kernel process thread multithreading context switch process control block
      cpu scheduling scheduler fcfs sjf shortest job first round robin time quantum priority scheduling
      preemption starvation aging convoy effect waiting time turnaround time deadlock mutual exclusion
      hold and wait no preemption circular wait banker algorithm safe state semaphore mutex critical
      section race condition synchronization producer consumer memory management paging page table
      segmentation virtual memory page fault thrashing tlb cache fragmentation file system disk
      scheduling system call interrupt kernel mode user mode fork`,
  },
  {
    subject: 'Computer Networks',
    text: `computer networks osi model tcp ip model physical layer data link layer network layer
      transport layer session layer presentation layer application layer tcp udp three way handshake
      syn ack connection oriented connectionless reliability flow control congestion control sliding
      window sequence number acknowledgement retransmission port socket ip address subnet subnetting
      cidr routing router switch hub mac address arp dns dhcp http https tls ssl ftp smtp packet
      frame bandwidth latency throughput firewall nat load balancer cdn`,
  },
  {
    subject: 'React',
    text: `react javascript typescript component props state jsx virtual dom reconciliation rendering
      hooks usestate useeffect usecontext usereducer usememo usecallback useref custom hook lifecycle
      mount unmount side effect dependency array context api redux store reducer action dispatch
      router single page application html css dom event handler controlled component frontend browser
      fetch api rest json`,
  },
];
