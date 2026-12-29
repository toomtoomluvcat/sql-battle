package main

import (
	"encoding/json"
	"fmt"
	"strings"

	pgq "github.com/pganalyze/pg_query_go/v6"
)

const maxSQL = 2000

func set(s string) map[string]bool {
	m := map[string]bool{}
	for _, w := range strings.Fields(s) {
		m[w] = true
	}
	return m
}

// Everything a player may use. Anything not named here is refused.
var (
	okNodes = set("SelectStmt ResTarget ColumnRef A_Star String Integer Float Boolean A_Const A_Expr BoolExpr NullTest BooleanTest FuncCall RangeVar RangeSubselect JoinExpr SubLink SortBy CaseExpr CaseWhen CoalesceExpr MinMaxExpr TypeCast TypeName Alias CommonTableExpr WithClause WindowDef List A_ArrayExpr")
	okFuncs = set("count sum avg min max round floor ceil ceiling abs mod upper lower initcap length char_length trim btrim ltrim rtrim substring substr left right concat string_agg row_number rank dense_rank lag lead first_value last_value bool_and bool_or extract")
	okTypes = set("int2 int4 int8 numeric float4 float8 text varchar bpchar bool")
)

type refusal struct {
	msg    string
	syntax bool
}

func (r refusal) Error() string { return r.msg }

// guard parses player SQL with Postgres' own grammar and checks every node.
// The read-only database role is the second wall behind it.
func guard(sql string) (err error) {
	if len(sql) > maxSQL {
		return refusal{msg: fmt.Sprintf("Keep your query under %d characters.", maxSQL)}
	}
	if strings.ContainsRune(sql, 0) {
		return refusal{msg: "Null characters are not allowed."}
	}
	js, e := pgq.ParseToJSON(sql)
	if e != nil {
		return refusal{msg: e.Error(), syntax: true}
	}
	var tree struct {
		Stmts []struct {
			Stmt map[string]any `json:"stmt"`
		} `json:"stmts"`
	}
	if e := json.Unmarshal([]byte(js), &tree); e != nil {
		return refusal{msg: "This query can't be read."}
	}
	switch {
	case len(tree.Stmts) == 0:
		return refusal{msg: "Write a query first."}
	case len(tree.Stmts) > 1:
		return refusal{msg: "Send one statement at a time."}
	case tree.Stmts[0].Stmt["SelectStmt"] == nil:
		return refusal{msg: "Only SELECT queries are allowed."}
	}
	ctes, froms := map[string]bool{}, 0
	walk(tree.Stmts[0].Stmt, func(k string, v any) {
		if m, ok := v.(map[string]any); ok && k == "CommonTableExpr" {
			ctes[str(m["ctename"])] = true
		}
	})
	defer func() {
		if r := recover(); r != nil {
			if x, ok := r.(refusal); ok {
				err = x
				return
			}
			panic(r)
		}
	}()
	no := func(f string, a ...any) { panic(refusal{msg: fmt.Sprintf(f, a...)}) }
	walk(tree.Stmts[0].Stmt, func(k string, v any) {
		switch k {
		case "intoClause":
			no("SELECT INTO is not allowed.")
		case "lockingClause":
			no("Row locks are not allowed.")
		case "valuesLists":
			no("VALUES is not allowed. Read from the tables.")
		}
		if k[0] >= 'A' && k[0] <= 'Z' && !okNodes[k] {
			no("%s is not allowed in this arena.", k)
		}
		m, ok := v.(map[string]any)
		if !ok {
			return
		}
		switch k {
		case "withClause", "WithClause":
			if m["recursive"] == true {
				no("WITH RECURSIVE is not allowed.")
			}
		case "RangeVar":
			if froms++; froms > 12 {
				no("Use at most 12 tables in one query.")
			}
			t := str(m["relname"])
			if _, known := schema[t]; m["schemaname"] != nil || m["catalogname"] != nil || !(known || ctes[t]) {
				no("You can't read %q. Use the story tables.", strings.TrimPrefix(str(m["schemaname"])+"."+t, "."))
			}
		case "FuncCall":
			if f, ok := builtin(m["funcname"], okFuncs); !ok {
				no("The function %s() is not allowed.", f)
			}
		case "TypeName", "typeName":
			if f, ok := builtin(m["names"], okTypes); !ok {
				no("The type %s is not allowed.", f)
			}
		case "A_Expr":
			if l, _ := m["name"].([]any); len(l) > 1 {
				no("OPERATOR() is not allowed.")
			}
		}
	})
	return nil
}
func str(v any) string { s, _ := v.(string); return s }
func builtin(v any, ok map[string]bool) (string, bool) {
	l, _ := v.([]any)
	var p []string
	for _, x := range l {
		m, _ := x.(map[string]any)
		s, _ := m["String"].(map[string]any)
		p = append(p, str(s["sval"]))
	}
	if len(p) == 0 || len(p) > 2 || (len(p) == 2 && p[0] != "pg_catalog") {
		return strings.Join(p, "."), false
	}
	return p[len(p)-1], ok[p[len(p)-1]]
}
func walk(n any, visit func(string, any)) {
	switch x := n.(type) {
	case []any:
		for _, v := range x {
			walk(v, visit)
		}
	case map[string]any:
		for k, v := range x {
			if k != "" {
				visit(k, v)
			}
			walk(v, visit)
		}
	}
}
