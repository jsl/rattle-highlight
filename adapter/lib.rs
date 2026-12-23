// SPDX-License-Identifier: Apache-2.0
//! One source file per Wasm instance. Only the three exported symbols
//! cross the boundary. Rust never dereferences a host-supplied address.
#![cfg(target_arch = "wasm32")]

use antt_elab::session::{CheckOptions, Status, Verdict, check_file_with};
use antt_elab::span::{LineMap, Span};
use antt_terms::{StackBudget, store::Limits, syntax::ArenaCapacity};
use serde_json::{Value, json};
use std::cell::RefCell;

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

// SAFETY: these export names are unique to this final module.
#[allow(unsafe_code)]
#[unsafe(no_mangle)]
pub extern "C" fn antt_input(len: usize) -> *mut u8 {
    assert!(len <= 65536);
    BUFFER.with_borrow_mut(|bytes| {
        bytes.resize(len, 0);
        bytes.as_mut_ptr()
    })
}

// SAFETY: unique export name, as above.
#[allow(unsafe_code)]
#[unsafe(no_mangle)]
pub extern "C" fn antt_output() -> *const u8 {
    BUFFER.with_borrow(|bytes| bytes.as_ptr())
}

// SAFETY: unique export name, as above.
#[allow(unsafe_code)]
#[unsafe(no_mangle)]
pub extern "C" fn antt_check() -> usize {
    let stack = StackBudget::at_thread_entry(640 << 10);
    let bytes = BUFFER.with(RefCell::take);
    let src = std::str::from_utf8(&bytes).unwrap();
    let result = check(src, stack);
    BUFFER.with_borrow_mut(|bytes| {
        *bytes = serde_json::to_vec(&result).unwrap();
        bytes.len()
    })
}

fn check(src: &str, stack: StackBudget) -> Value {
    let limits = Limits::on(stack)
        .with_arena(ArenaCapacity::with_nodes(1 << 16))
        .with_max_steps(1_000_000)
        .with_max_bytes(64 << 20);
    let checked = check_file_with(src, CheckOptions::under(limits));
    let lines = LineMap::new(src);
    let location = |span: Span| {
        let (line, column) = lines.line_col(src, span.start);
        json!({"line":line, "column":column, "start":span.start, "end":span.end})
    };
    let mut errors = vec![];
    for e in checked
        .stopped
        .iter()
        .chain(checked.decls.iter().flat_map(|d| &d.errors))
    {
        errors.push(json!({"code":e.kind.name(),"message":e.words(),"location":location(e.span)}));
    }
    let mut goals = vec![];
    for d in &checked.decls {
        if d.status == Status::Axiom {
            errors.push(json!({"code":"axiom","message":"An axiom is not a proof.","location":location(d.span)}));
        }
        for g in &d.goals {
            let context: Vec<_> = g
                .context
                .iter()
                .map(|entry| {
                    json!({
                        "name":entry.name, "type":entry.ty.as_ref().map(|t| &t.glued)
                    })
                })
                .collect();
            goals.push(
                json!({"id":g.id, "name":g.name, "location":location(g.span),
                "context":context, "expected":g.goal.as_ref().map(|t| &t.glued)}),
            );
        }
        for o in &d.obligations {
            errors.push(json!({"code":"unsolved","location":location(o.span),"message":format!("{} : {}",o.id,o.ty.glued)}));
        }
    }
    if checked.decls.is_empty() && errors.is_empty() {
        errors.push(json!({"code":"empty","message":"Write a declaration.","location":location(Span::default())}));
    }
    let verdict = checked.verdict();
    let status = if !checked.all_caught().is_empty() {
        "failed"
    } else if !errors.is_empty() {
        "rejected"
    } else if !goals.is_empty() {
        "open"
    } else if verdict == Verdict::Accepted
        && checked.decls.iter().all(|d| d.status == Status::Admitted)
    {
        "accepted"
    } else {
        "rejected"
    };
    json!({"status":status,"verdict":verdict.name(),"errors":errors,"goals":goals})
}
