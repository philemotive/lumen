// the C learning path: cards you answer by typing the code and pressing enter.
// c(code, task, use case, what it does / output, extra)
//   extra: { alt: [other spellings that also count], parts: [[piece, meaning], ...] }
(() => {
const c = (k, d, w, m, x) => Object.assign({ k, d, w, m }, x);

window.TA_C = {
  'first program': [
    c('#include <stdio.h>', 'include the standard input/output header', 'needed for printf, puts, fgets and every other io function.',
      'the preprocessor pastes the declarations of stdio.h in here', { parts: [['#include', 'paste a header in'], ['<stdio.h>', 'standard io, from the system']] }),
    c('int main(void) {', 'start the main function that takes no arguments', 'every C program starts in main. void says: no parameters.',
      'the operating system calls main and reads its return value', { parts: [['int', 'returns an int'], ['main', 'the entry point'], ['(void)', 'no parameters']] }),
    c('printf("hello\\n");', 'print hello and a newline', 'the first line of every C program. \\n ends the line.',
      'hello', { parts: [['printf', 'print formatted'], ['\\n', 'newline']] }),
    c('return 0;', 'end main and report success', '0 means success to the shell; anything else is an error code.',
      '$ echo $?  ->  0'),
    c('}', 'close the function body', 'every { needs its }.', ''),
    c('// todo: check input', 'write a one-line comment: todo: check input', 'comments for the next reader, often you.',
      'ignored by the compiler'),
    c('/* clamp to range */', 'write a block comment: clamp to range', 'the classic C comment, works in every standard.',
      'ignored by the compiler'),
    c('puts("done");', 'print done with a newline, without formatting', 'simpler and faster than printf when you print a plain string.',
      'done'),
  ],
  'types & variables': [
    c('int count = 0;', 'declare an int count starting at 0', 'always initialise: an uninitialised local holds garbage.',
      'count == 0', { parts: [['int', 'whole number'], ['count', 'the name'], ['= 0', 'initial value']] }),
    c('double ratio = 0.5;', 'declare a double ratio of 0.5', 'double is the default floating point type in C.',
      'ratio == 0.5'),
    c("char grade = 'A';", 'declare a char grade holding the letter A', 'single quotes for one character, double quotes for strings.',
      "grade == 65 (the ascii code of 'A')"),
    c('unsigned int mask = 0xff;', 'declare an unsigned int mask of hex ff', 'unsigned for bit masks and sizes that can never be negative.',
      'mask == 255', { alt: ['unsigned mask = 0xff;'], parts: [['unsigned', 'no sign bit'], ['0xff', 'hexadecimal 255']] }),
    c('const int max = 100;', 'declare a constant int max of 100', 'const makes the compiler stop you from changing it by accident.',
      'max = 5;  ->  error: assignment of read-only variable'),
    c('long total = 0L;', 'declare a long total starting at zero, with a long literal', 'long when an int might overflow.',
      'total == 0', { alt: ['long total = 0;'] }),
    c('size_t n = sizeof(int);', 'store the size of an int in a size_t n', 'size_t is the type for sizes and counts; sizeof gives bytes.',
      'n == 4 on most machines', { parts: [['size_t', 'unsigned size type'], ['sizeof', 'size in bytes']] }),
    c('double avg = (double)sum / n;', 'divide sum by n as floating point into avg', 'without the cast, two ints divide as integers and lose the fraction.',
      '7 / 2 == 3, (double)7 / 2 == 3.5', { parts: [['(double)', 'cast: convert first'], ['/', 'divide']] }),
    c('printf("%d %f\\n", count, ratio);', 'print count as an int and ratio as a double', '%d for int, %f for double, %s for strings, %c for chars.',
      '0 0.500000'),
    c('printf("%zu\\n", n);', 'print the size_t n', '%zu is the right format for size_t. %d is wrong there.',
      '4'),
  ],
  'operators & decisions': [
    c('if (x > 0) {', 'start an if block for x greater than 0', 'decisions. always use braces, even for one line.',
      ''),
    c('} else if (x == 0) {', 'continue with an else if for x equal to 0', '== compares, = assigns. mixing them up is the classic C bug.',
      '', { parts: [['==', 'compare'], ['else if', 'next condition']] }),
    c('} else {', 'continue with the else branch', 'what happens when no condition matched.', ''),
    c('if (a > 0 && b > 0) {', 'start an if for a and b both greater than 0', '&& is and. the second test only runs if the first is true.',
      '', { parts: [['&&', 'and, short-circuit']] }),
    c('if (!found || n == 0) {', 'start an if for not found or n equal to 0', '|| is or, ! is not.', '', { parts: [['!', 'not'], ['||', 'or']] }),
    c('int sign = x < 0 ? -1 : 1;', 'set sign to -1 if x is negative, else 1, in one line', 'the ternary operator: a small if/else that gives a value.',
      'x == -5  ->  sign == -1', { parts: [['?', 'if'], [':', 'else']] }),
    c('switch (cmd) {', 'start a switch on cmd', 'many fixed cases of one integer value: cleaner than a chain of if.',
      ''),
    c("case 'q':", 'add a case for the character q', 'one value per case. chars and ints work, strings do not.', ''),
    c('break;', 'leave the switch or loop', 'without break, the next case runs too (fall-through).', ''),
    c('default:', 'add the default case of the switch', 'what happens for every value without its own case.', ''),
    c('x += 2;', 'add 2 to x in place', 'compound assignment: += -= *= /= %= all work the same way.', 'x = x + 2', { alt: ['x = x + 2;'] }),
    c('int r = n % 2;', 'store the remainder of n divided by 2 in r', 'modulo: n % 2 == 0 means n is even.', '7 % 2 == 1'),
  ],
  'loops': [
    c('for (int i = 0; i < n; i++) {', 'loop with i from 0 to n-1', 'the loop you write most. start, condition, step.',
      'i = 0, 1, ... n-1', { parts: [['int i = 0', 'start'], ['i < n', 'keep going while'], ['i++', 'step']] }),
    c('while (n > 0) {', 'loop while n is greater than 0', 'when you do not know in advance how many rounds it takes.', ''),
    c('do {', 'start a do-while loop', 'the body runs at least once; the test comes at the end.', ''),
    c('} while (again);', 'end a do-while that repeats while again is true', 'note the semicolon after the condition.', ''),
    c('continue;', 'skip the rest of this round of the loop', 'jump straight to the next iteration.', ''),
    c('for (;;) {', 'start an endless loop with for', 'leave it with break or return. common in servers and event loops.', '', { alt: ['while (1) {'] }),
    c('for (int i = n - 1; i >= 0; i--) {', 'loop with i from n-1 down to 0', 'counting down. careful: with size_t, i >= 0 is always true.', ''),
    c('while ((c = getchar()) != EOF) {', 'read characters one by one until the end of input', 'the classic K&R input loop. c must be an int, not a char, to hold EOF.',
      '', { parts: [['getchar()', 'next character'], ['EOF', 'end of input']] }),
  ],
  'functions': [
    c('int add(int a, int b);', 'declare a prototype for add that takes two ints and returns an int', 'prototypes let you call a function before its body appears.',
      ''),
    c('int add(int a, int b) {', 'start the definition of add with two int parameters', 'parameters are copies: changing a inside does not change the caller.', ''),
    c('return a + b;', 'return the sum of a and b', 'return ends the function and hands back the value.', ''),
    c('void log_msg(const char *msg) {', 'start a function log_msg that takes a string and returns nothing', 'void: no return value. const char *: a string you promise not to change.',
      '', { parts: [['void', 'returns nothing'], ['const char *', 'read-only string']] }),
    c('static int counter(void) {', 'start a function counter that is private to this file', 'static on a function: invisible to other .c files.', ''),
    c('static int calls = 0;', 'declare a variable calls that keeps its value between calls', 'static inside a function: lives for the whole program, starts at 0 once.', ''),
    c('int r = add(2, 3);', 'call add with 2 and 3 and store the result in r', 'arguments are evaluated and copied into the parameters.', 'r == 5'),
    c('void swap(int *a, int *b) {', 'start a swap function that gets two int pointers', 'to change the caller\'s variables you pass their addresses.', ''),
    c('swap(&x, &y);', 'call swap with the addresses of x and y', '& gives the address; swap can now change x and y.', ''),
  ],
  'arrays & strings': [
    c('int nums[5] = {0};', 'declare an array nums of 5 ints, all 0', '{0} zeroes the whole array.', 'nums == {0, 0, 0, 0, 0}'),
    c('int primes[] = {2, 3, 5, 7};', 'declare an array primes with 2, 3, 5 and 7', 'the size comes from the initialiser.', 'sizeof primes / sizeof primes[0] == 4'),
    c('size_t len = sizeof a / sizeof a[0];', 'compute the number of elements of the array a', 'only works on a real array, not on a pointer you got as a parameter.',
      '', { alt: ['size_t len = sizeof(a) / sizeof(a[0]);'] }),
    c('char name[] = "ada";', 'declare a string name holding ada', 'a string is a char array ending in \'\\0\'. this one has 4 bytes.', "name == {'a', 'd', 'a', '\\0'}"),
    c('#include <string.h>', 'include the string functions header', 'strlen, strcmp, strcpy, memcpy, memset live here.', ''),
    c('size_t n = strlen(s);', 'store the length of the string s in n', 'strlen counts up to the \'\\0\', which it does not count.', 'strlen("ada") == 3'),
    c('if (strcmp(a, b) == 0) {', 'start an if for the strings a and b being equal', 'never compare strings with ==, that compares addresses.', '', { parts: [['strcmp', 'compare strings'], ['== 0', 'equal']] }),
    c('snprintf(buf, sizeof buf, "%d", n);', 'write n as text into buf without overflowing it', 'the safe way to build strings: it never writes past sizeof buf.', 'buf == "42"', { alt: ['snprintf(buf, sizeof(buf), "%d", n);'] }),
    c('memset(buf, 0, sizeof buf);', 'fill buf with zero bytes', 'clear a buffer before reuse.', '', { alt: ['memset(buf, 0, sizeof(buf));'] }),
    c('memcpy(dst, src, n);', 'copy n bytes from src to dst', 'fast copy of raw bytes; the areas must not overlap (use memmove then).', ''),
  ],
  'pointers': [
    c('int *p = &x;', 'declare an int pointer p to the variable x', 'a pointer holds an address. & takes the address of x.',
      'p == &x', { alt: ['int* p = &x;'], parts: [['int *', 'pointer to int'], ['&x', 'address of x']] }),
    c('*p = 42;', 'set the int that p points to to 42', '* follows the pointer. after this, x is 42.', 'x == 42'),
    c('int *q = NULL;', 'declare an int pointer q that points nowhere', 'always set pointers to NULL until they point somewhere real.', '', { alt: ['int* q = NULL;'] }),
    c('if (p != NULL) {', 'start an if for p not being NULL', 'check before you follow a pointer. a NULL dereference crashes.', '', { alt: ['if (p) {'] }),
    c('p++;', 'move p to the next element', 'pointer arithmetic moves by the size of the type, not by one byte.', 'p moves 4 bytes for an int *'),
    c('int v = *(a + 2);', 'read the element at index 2 of a with pointer arithmetic', 'a[2] is exactly *(a + 2).', '', { alt: ['int v = a[2];'] }),
    c('const char *msg = "hi";', 'declare msg pointing to the string literal hi', 'string literals are read-only: const says so.', '', { alt: ['const char* msg = "hi";'] }),
    c('int **pp = &p;', 'declare pp as a pointer to the int pointer p', 'pointers to pointers: for functions that must change a pointer.', '', { alt: ['int** pp = &p;'] }),
    c('void (*cb)(int);', 'declare cb as a pointer to a function taking an int and returning nothing', 'function pointers: callbacks and tables of handlers.', ''),
  ],
  'structs': [
    c('struct point {', 'start a struct named point', 'group related values into one type.', ''),
    c('int x, y;', 'add two int fields x and y', 'fields of the same type can share one line.', '', { alt: ['int x; int y;'] }),
    c('};', 'close the struct definition', 'the semicolon after the brace is required.', ''),
    c('struct point p = {1, 2};', 'declare a point p at 1, 2', 'initialise fields in order.', 'p.x == 1, p.y == 2'),
    c('struct point p = {.x = 1, .y = 2};', 'declare a point p with designated initialisers for x and y', 'name the fields: clearer, and order does not matter.', ''),
    c('typedef struct point Point;', 'make Point a shorter name for struct point', 'typedef saves writing struct every time.', 'Point p;'),
    c('p.x = 5;', 'set the field x of the struct p to 5', 'the dot reaches into a struct value.', ''),
    c('pp->x = 5;', 'set the field x through the struct pointer pp', '-> is (*pp).x: follow the pointer, then reach into the struct.', '', { alt: ['(*pp).x = 5;'] }),
  ],
  'memory': [
    c('#include <stdlib.h>', 'include the standard library header', 'malloc, free, exit, atoi, qsort live here.', ''),
    c('int *a = malloc(n * sizeof *a);', 'allocate an array of n ints on the heap into a', 'sizeof *a follows the type of a, so it stays right if the type changes.',
      '', { alt: ['int *a = malloc(n * sizeof(int));', 'int* a = malloc(n * sizeof *a);'], parts: [['malloc', 'allocate bytes'], ['sizeof *a', 'size of one element']] }),
    c('if (a == NULL) return 1;', 'stop with 1 if the allocation failed', 'malloc returns NULL when there is no memory. always check.', '', { alt: ['if (!a) return 1;'] }),
    c('free(a);', 'give the memory of a back', 'every malloc needs exactly one free.', ''),
    c('a = NULL;', 'set a to NULL after freeing it', 'a freed pointer still holds the old address. NULL makes a second free harmless.', ''),
    c('int *z = calloc(n, sizeof *z);', 'allocate n ints set to zero into z', 'calloc zeroes the memory and checks the multiplication for overflow.', '', { alt: ['int *z = calloc(n, sizeof(int));'] }),
    c('tmp = realloc(a, m * sizeof *a);', 'grow the array a to m elements into tmp', 'assign to a temporary: if realloc fails, a is still valid and must still be freed.', '', { alt: ['tmp = realloc(a, m * sizeof(int));'] }),
    c('char *copy = strdup(s);', 'make a heap copy of the string s', 'strdup mallocs and copies; free the copy later.', ''),
  ],
  'preprocessor & build': [
    c('#define MAX 64', 'define a constant MAX of 64', 'macros are text replacement. no semicolon, no type.', ''),
    c('#define SQ(x) ((x) * (x))', 'define a macro SQ that squares its argument', 'parentheses everywhere: SQ(a + 1) would break without them.', 'SQ(3) == 9'),
    c('#ifndef UTIL_H', 'start an include guard for UTIL_H', 'headers get included twice by accident; the guard makes the second time empty.', ''),
    c('#define UTIL_H', 'define UTIL_H for the include guard', 'the line right after #ifndef.', ''),
    c('#endif', 'close the include guard', 'at the very end of the header.', ''),
    c('#include "util.h"', 'include your own header util.h', 'quotes: search the project first. angle brackets: the system.', ''),
    c('gcc -Wall -Wextra -o app main.c', 'compile main.c into app with the usual warnings', 'turn on warnings from day one: they find real bugs.', '$ ./app', { parts: [['-Wall -Wextra', 'more warnings'], ['-o app', 'output name']] }),
    c('gcc -g -fsanitize=address -o app main.c', 'compile main.c into app with debug info and the address sanitizer', 'finds out-of-bounds writes and use-after-free the moment they happen.', ''),
    c('./app', 'run the compiled program app', 'programs in the current directory need ./ in front.', ''),
    c('gdb ./app', 'start the debugger on app', 'break main, run, next, print x: the four commands you need first.', ''),
  ],
  'files & io': [
    c('FILE *f = fopen("data.txt", "r");', 'open data.txt for reading into f', '"r" read, "w" write (truncates), "a" append.', '', { alt: ['FILE* f = fopen("data.txt", "r");'] }),
    c('if (f == NULL) { perror("fopen"); return 1; }', 'print the system error and stop if the file did not open', 'perror says why: no such file, permission denied.', 'fopen: No such file or directory', { alt: ['if (!f) { perror("fopen"); return 1; }'] }),
    c('while (fgets(line, sizeof line, f)) {', 'read the file line by line into line', 'fgets never writes past the buffer; it keeps the newline.', '', { alt: ['while (fgets(line, sizeof(line), f)) {', 'while (fgets(line, sizeof line, f) != NULL) {'] }),
    c('fclose(f);', 'close the file f', 'flushes what is buffered and frees the handle.', ''),
    c('fprintf(stderr, "error: %s\\n", msg);', 'print an error message with msg to standard error', 'errors go to stderr, so they do not end up in piped output.', 'error: ...'),
    c('int main(int argc, char **argv) {', 'start main with the command line arguments', 'argc counts them, argv holds them; argv[0] is the program name.', '', { alt: ['int main(int argc, char *argv[]) {'] }),
    c('if (argc < 2) return 1;', 'stop with 1 when no argument was given', 'check argc before you read argv[1].', ''),
    c('int n = atoi(argv[1]);', 'turn the first argument into an int n', 'quick conversion; strtol is the careful one that reports errors.', ''),
  ],
  'idioms': [
    c('for (Node *it = head; it; it = it->next) {', 'walk a linked list from head to the end', 'the loop for every linked list.', '', { alt: ['for (Node *it = head; it != NULL; it = it->next) {'] }),
    c('qsort(a, n, sizeof *a, cmp_int);', 'sort the array a of n elements with the compare function cmp_int', 'qsort sorts anything; the compare function decides the order.', '', { alt: ['qsort(a, n, sizeof(int), cmp_int);'] }),
    c('return (x > y) - (x < y);', 'return -1, 0 or 1 comparing x and y without overflow', 'the safe body of a compare function; x - y can overflow.', ''),
    c('goto cleanup;', 'jump to the cleanup label', 'the one accepted goto in C: one exit path that frees everything.', ''),
    c('assert(p != NULL);', 'stop the program if p is NULL, in debug builds', 'assert documents what must be true; #include <assert.h>.', '', { alt: ['assert(p);'] }),
    c('uint8_t flags = 0;', 'declare an 8-bit unsigned flags starting at 0', 'fixed-width types from <stdint.h>: when the size matters.', ''),
    c('flags |= 1u << 3;', 'set bit 3 of flags', '| sets bits, & tests them, & ~ clears them.', 'flags == 8', { alt: ['flags |= (1u << 3);', 'flags |= 1 << 3;'] }),
    c('if (flags & (1u << 3)) {', 'start an if for bit 3 of flags being set', 'mask and test.', '', { alt: ['if (flags & 1u << 3) {'] }),
    c('enum color { RED, GREEN, BLUE };', 'declare an enum color with RED, GREEN and BLUE', 'named integer constants: RED is 0, GREEN 1, BLUE 2.', ''),
  ],
};
})();

// more C to type in the programming mode: the patterns of the learning path, in context
(() => {
  const more = [
`struct node {
    int value;
    struct node *next;
};

struct node *push(struct node *head, int value) {
    struct node *n = malloc(sizeof *n);
    if (n == NULL) {
        return head;
    }
    n->value = value;
    n->next = head;
    return n;
}`,
`void free_list(struct node *head) {
    while (head != NULL) {
        struct node *next = head->next;
        free(head);
        head = next;
    }
}`,
`static int cmp_int(const void *a, const void *b) {
    int x = *(const int *)a;
    int y = *(const int *)b;
    return (x > y) - (x < y);
}`,
`size_t count_lines(FILE *f) {
    char line[256];
    size_t n = 0;
    while (fgets(line, sizeof line, f)) {
        n++;
    }
    return n;
}`,
`#ifndef VEC_H
#define VEC_H

#include <stddef.h>

typedef struct {
    int *data;
    size_t len;
    size_t cap;
} Vec;

int vec_push(Vec *v, int x);

#endif`,
`int vec_push(Vec *v, int x) {
    if (v->len == v->cap) {
        size_t cap = v->cap ? v->cap * 2 : 8;
        int *tmp = realloc(v->data, cap * sizeof *tmp);
        if (tmp == NULL) {
            return -1;
        }
        v->data = tmp;
        v->cap = cap;
    }
    v->data[v->len++] = x;
    return 0;
}`,
`void reverse(char *s) {
    size_t i = 0, j = strlen(s);
    while (i + 1 < j) {
        char t = s[i];
        s[i++] = s[--j];
        s[j] = t;
    }
}`,
`int main(int argc, char **argv) {
    FILE *f = fopen(argv[1], "r");
    if (f == NULL) {
        perror("fopen");
        return 1;
    }
    printf("%zu lines\\n", count_lines(f));
    fclose(f);
    return 0;
}`,
  ];
  if (window.TA_DATA && window.TA_DATA.code && window.TA_DATA.code.c) window.TA_DATA.code.c.push(...more);
})();
